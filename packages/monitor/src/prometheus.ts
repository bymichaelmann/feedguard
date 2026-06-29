import * as http from 'http';
import { LivenessCheckResult, summarizeResults } from './checker';
import { SequencerStatus } from './sequencer';

/**
 * Thread-safe metrics store for Prometheus scraping.
 */
class MetricsStore {
  private feeds: Map<string, LivenessCheckResult> = new Map();
  private sequencers: Map<string, SequencerStatus> = new Map();
  private lastUpdateTimestamp: number = 0;

  updateFeed(result: LivenessCheckResult): void {
    const key = `${result.target.chain}:${result.target.proxyAddress}`;
    this.feeds.set(key, result);
    this.lastUpdateTimestamp = Math.floor(Date.now() / 1000);
  }

  updateFeeds(results: LivenessCheckResult[]): void {
    for (const r of results) {
      this.updateFeed(r);
    }
  }

  updateSequencer(status: SequencerStatus): void {
    this.sequencers.set(status.chain, status);
    this.lastUpdateTimestamp = Math.floor(Date.now() / 1000);
  }

  getAllFeeds(): LivenessCheckResult[] {
    return Array.from(this.feeds.values());
  }

  getAllSequencers(): SequencerStatus[] {
    return Array.from(this.sequencers.values());
  }

  /**
   * Generate Prometheus text format metrics.
   */
  toPrometheusText(): string {
    const lines: string[] = [];

    // Helpers
    const escape = (s: string) => s.replace(/"/g, '\\"').replace(/\n/g, '\\n');
    const label = (k: string, v: string) => `${k}="${escape(v)}"`;
    const emitGauge = (name: string, help: string, dataLines: string[]) => {
      if (dataLines.length === 0) return;
      lines.push(`# HELP ${name} ${help}`);
      lines.push(`# TYPE ${name} gauge`);
      for (const line of dataLines) lines.push(line);
    };

    // Feed heartbeat metrics
    const heartbeatLines: string[] = [];
    for (const result of this.feeds.values()) {
      const lbls = [
        label('chain', result.target.chain),
        label('proxy_address', result.target.proxyAddress),
        label('name', result.target.name),
        label('description', result.description),
        label('status', result.staleness.status),
      ].join(',');
      heartbeatLines.push(`feedguard_feed_heartbeat_seconds{${lbls}} ${result.staleness.age}`);
    }
    emitGauge('feedguard_feed_heartbeat_seconds', 'Age of last feed update', heartbeatLines);

    // Feed status metrics
    const statusLines: string[] = [];
    const statusMap: Record<string, number> = { dead: 0, stale: 1, warning: 2, healthy: 3 };
    for (const result of this.feeds.values()) {
      const lbls = [
        label('chain', result.target.chain),
        label('proxy_address', result.target.proxyAddress),
        label('name', result.target.name),
      ].join(',');
      statusLines.push(`feedguard_feed_status{${lbls}} ${statusMap[result.staleness.status] || 0}`);
    }
    emitGauge('feedguard_feed_status', 'Status of feed (0=dead,1=stale,2=warning,3=healthy)', statusLines);

    // Sequencer metrics
    const seqLines: string[] = [];
    for (const st of this.sequencers.values()) {
      const lbls = [label('chain', st.chain)].join(',');
      seqLines.push(`feedguard_sequencer_up{${lbls}} ${st.isUp ? 1 : 0}`);
    }
    emitGauge('feedguard_sequencer_up', 'Whether L2 sequencer is up (1=up,0=down)', seqLines);

    // Summary feeds metrics
    const summary = summarizeResults(this.getAllFeeds());
    emitGauge('feedguard_feeds_total', 'Total feeds monitored', [`feedguard_feeds_total ${summary.total}`]);
    emitGauge('feedguard_feeds_healthy', 'Healthy feeds count', [`feedguard_feeds_healthy ${summary.healthy}`]);
    emitGauge('feedguard_feeds_warning', 'Warning feeds count', [`feedguard_feeds_warning ${summary.warning}`]);
    emitGauge('feedguard_feeds_stale', 'Stale feeds count', [`feedguard_feeds_stale ${summary.stale}`]);
    emitGauge('feedguard_feeds_dead', 'Dead feeds count', [`feedguard_feeds_dead ${summary.dead}`]);

    // Metadata
    lines.push('# HELP feedguard_last_update_seconds Timestamp of last metrics update');
    lines.push('# TYPE feedguard_last_update_seconds gauge');
    lines.push(`feedguard_last_update_seconds ${this.lastUpdateTimestamp}`);

    return lines.join('\n') + '\n';
  }

  /**
   * Reset all stored metrics.
   */
  reset(): void {
    this.feeds.clear();
    this.sequencers.clear();
    this.lastUpdateTimestamp = 0;
  }
}

// Global singleton
export const metricsStore = new MetricsStore();

/**
 * Start a Prometheus /metrics HTTP server.
 * Returns the http.Server instance.
 */
export function startPrometheusServer(port: number = 9090): http.Server {
  const server = http.createServer((_req, res) => {
    const text = metricsStore.toPrometheusText();
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(text);
  });

  server.listen(port, () => {
    console.log(`Prometheus metrics server listening on port ${port}`);
  });

  return server;
}
