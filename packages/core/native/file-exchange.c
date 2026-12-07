#define _GNU_SOURCE
#include <node_api.h>
#include <uv.h>

#include <errno.h>
#include <fcntl.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/xattr.h>
#include <unistd.h>

static bool preserve_attribute(const char *name) {
  return strncmp(name, "user.", 5) == 0 ||
         strcmp(name, "system.posix_acl_access") == 0;
}

static bool path_unchanged(const char *path, const struct stat *before) {
  struct stat now;
  if (lstat(path, &now) == -1) return false;
  if (now.st_dev == before->st_dev && now.st_ino == before->st_ino &&
      now.st_ctim.tv_sec == before->st_ctim.tv_sec &&
      now.st_ctim.tv_nsec == before->st_ctim.tv_nsec) return true;
  errno = ESTALE;
  return false;
}

// Attribute lists are NUL-separated names, including a final NUL.
static char *attribute_names(int fd, ssize_t *length) {
  *length = flistxattr(fd, NULL, 0);
  if (*length == -1 && errno == ENOTSUP) *length = 0;
  if (*length == -1) return NULL;
  if (*length == 0) return calloc(1, 1);
  char *names = malloc((size_t)*length);
  if (!names) return NULL;
  *length = flistxattr(fd, names, (size_t)*length);
  if (*length != -1) return names;
  int saved = errno;
  free(names);
  errno = saved;
  return NULL;
}

static bool name_in_list(const char *name, const char *list, ssize_t length) {
  const char *end = list + length;
  for (const char *at = list; at < end; at += strlen(at) + 1)
    if (strcmp(name, at) == 0) return true;
  return false;
}

static int copy_attribute(int source, int candidate, const char *name) {
  ssize_t size = fgetxattr(source, name, NULL, 0);
  if (size == -1) return -1;
  size_t capacity = size == 0 ? 1 : (size_t)size;
  void *value = malloc(capacity);
  if (!value) return -1;
  ssize_t read = fgetxattr(source, name, value, capacity);
  int result = read == -1 ? -1 : fsetxattr(candidate, name, value, (size_t)read, 0);
  int saved = errno;
  free(value);
  errno = saved;
  return result;
}

static int copy_metadata(int source, int candidate,
                         const struct stat *original, const struct stat *stage) {
  if (original->st_uid != stage->st_uid || original->st_gid != stage->st_gid) {
    if (fchown(candidate, original->st_uid, original->st_gid) == -1) return -1;
  }

  ssize_t source_len, candidate_len;
  char *source_names = attribute_names(source, &source_len);
  if (!source_names) return -1;
  char *candidate_names = attribute_names(candidate, &candidate_len);
  int result = -1;
  if (!candidate_names) goto done;

  // A stage can inherit an ACL from its own directory. Drop entries that the
  // original did not have, before changing mode can make them effective.
  for (const char *at = candidate_names; at < candidate_names + candidate_len;
       at += strlen(at) + 1) {
    if (preserve_attribute(at) && !name_in_list(at, source_names, source_len) &&
        fremovexattr(candidate, at) == -1) goto done;
  }
  // Copy plain permission bits, never privilege bits or capabilities.
  if (fchmod(candidate, original->st_mode & 0777) == -1) goto done;
  for (const char *at = source_names; at < source_names + source_len;
       at += strlen(at) + 1)
    if (preserve_attribute(at) && copy_attribute(source, candidate, at) == -1) goto done;

  struct stat verified;
  if (fstat(candidate, &verified) == -1) goto done;
  if (verified.st_uid != original->st_uid || verified.st_gid != original->st_gid ||
      (verified.st_mode & 07777) != (original->st_mode & 0777)) {
    errno = EACCES;
    goto done;
  }
  result = 0;
done: {
    int saved = errno;
    free(candidate_names);
    free(source_names);
    errno = saved;
    return result;
  }
}

static char *path_argument(napi_env env, napi_value arg) {
  size_t length;
  if (napi_get_value_string_utf8(env, arg, NULL, 0, &length) != napi_ok) {
    errno = EINVAL;
    return NULL;
  }
  char *out = malloc(length + 1);
  if (!out) return NULL;
  if (napi_get_value_string_utf8(env, arg, out, length + 1, &length) == napi_ok &&
      strlen(out) == length) return out;
  free(out);
  errno = EINVAL;
  return NULL;
}

static napi_value run(napi_env env, napi_callback_info info, bool swap) {
  napi_value args[2], value;
  size_t argc = 2;
  if (napi_get_cb_info(env, info, &argc, args, NULL, NULL) != napi_ok || argc != 2) {
    napi_throw_type_error(env, "EINVAL", "Two file paths are required");
    return NULL;
  }

  char *source = path_argument(env, args[swap ? 1 : 0]);
  char *candidate = NULL;
  int source_fd = -1, candidate_fd = -1, result = -1;
  struct stat original, stage;
  if (!source || !(candidate = path_argument(env, args[swap ? 0 : 1]))) goto done;
  source_fd = open(source, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK);
  if (source_fd == -1) goto done;
  candidate_fd = open(candidate, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK);
  if (candidate_fd == -1) goto done;
  if (fstat(source_fd, &original) == -1 || fstat(candidate_fd, &stage) == -1) goto done;
  if (!S_ISREG(original.st_mode) || !S_ISREG(stage.st_mode) ||
      (original.st_dev == stage.st_dev && original.st_ino == stage.st_ino)) {
    errno = EINVAL;
    goto done;
  }
  if (copy_metadata(source_fd, candidate_fd, &original, &stage) == -1 ||
      fstat(candidate_fd, &stage) == -1 ||
      !path_unchanged(candidate, &stage) ||
      !path_unchanged(source, &original)) goto done;

  if (!swap) {
    result = 1;
    goto done;
  }

#ifdef SYS_renameat2
  if (syscall(SYS_renameat2, AT_FDCWD, candidate, AT_FDCWD, source, RENAME_EXCHANGE) == 0)
    result = 1;
  else if (errno == ENOSYS || errno == EOPNOTSUPP || errno == EINVAL)
    result = 0;
#else
  result = 0;
#endif
done: {
    int saved = errno;
    free(candidate);
    free(source);
    if (candidate_fd != -1) close(candidate_fd);
    if (source_fd != -1) close(source_fd);
    if (result == -1) {
      const char *code = saved == ESTALE ? "ESTALE" : uv_err_name(uv_translate_sys_error(saved));
      napi_throw_error(env, code, strerror(saved));
      return NULL;
    }
    napi_get_boolean(env, result == 1, &value);
    return value;
  }
}

static napi_value exchange(napi_env env, napi_callback_info info) {
  return run(env, info, true);
}

static napi_value copy(napi_env env, napi_callback_info info) {
  return run(env, info, false);
}

static napi_value init(napi_env env, napi_value exports) {
  napi_property_descriptor methods[] = {
    { .utf8name = "exchangeFiles", .method = exchange },
    { .utf8name = "copyReplacementMetadata", .method = copy },
  };
  napi_define_properties(env, exports, sizeof methods / sizeof *methods, methods);
  return exports;
}

NAPI_MODULE(relatlas_files, init)
