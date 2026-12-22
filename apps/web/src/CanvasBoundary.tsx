import { tr } from './language';
import { Component, Fragment, createRef, type ReactNode } from 'react';
import { Globe2 } from 'lucide-react';
import { wasReleased } from './graphics/resources';

export class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean; recovering: boolean; generation: number }> {
  state = { failed: false, recovering: false, generation: 0 };
  private root = createRef<HTMLDivElement>();
  private surface = createRef<HTMLDivElement>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private lastAutomaticRecovery = 0;
  static getDerivedStateFromError() { return { failed: true, recovering: false }; }
  private retry = () => {
    clearTimeout(this.timer);
    this.setState(current => ({ failed: false, recovering: false, generation: current.generation + 1 }));
  };
  private onContextLost = (event: Event) => {
    const canvas = event.target;
    if (!(canvas instanceof HTMLCanvasElement) || wasReleased(canvas)) return;
    event.preventDefault();
    clearTimeout(this.timer);
    // Hide the failed compositor surface before React's next commit.
    if (this.surface.current) this.surface.current.style.visibility = 'hidden';
    const now = performance.now();
    const automatic = !this.lastAutomaticRecovery || now - this.lastAutomaticRecovery > 30_000;
    this.setState({ recovering: automatic, failed: !automatic });
    if (automatic) {
      this.lastAutomaticRecovery = now;
      // Rebuild only this view. Repeated failures require an explicit retry,
      // instead of repeatedly allocating contexts on an unhealthy GPU.
      this.timer = setTimeout(this.retry, 250);
    }
  };
  componentDidMount() { this.root.current?.addEventListener('webglcontextlost', this.onContextLost, true); }
  componentWillUnmount() {
    clearTimeout(this.timer);
    this.root.current?.removeEventListener('webglcontextlost', this.onContextLost, true);
  }
  render() {
    const { failed, recovering, generation } = this.state;
    return <div className="canvas-boundary" ref={this.root}>
      {!failed && <div className="canvas-boundary-surface" ref={this.surface} style={{ visibility: recovering ? 'hidden' : 'visible' }}><Fragment key={generation}>{this.props.children}</Fragment></div>}
      {recovering && <div className="canvas-fallback" role="status">{tr('正在恢复三维视图…')}</div>}
      {failed && <div className="canvas-fallback" role="alert"><Globe2 size={38} /><h3>{tr('三维视图暂不可用')}</h3><p>{tr('图形画布未能正常工作，知识阅读仍然可用。')}</p><button className="canvas-retry" onClick={this.retry}>{tr('重新加载视图')}</button></div>}
    </div>;
  }
}
