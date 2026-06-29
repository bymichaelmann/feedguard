import { metricsStore } from '../prometheus';

describe('metricsStore', () => {
  beforeEach(() => {
    metricsStore.reset();
  });

  it('generates prometheus text with no metrics', () => {
    const text = metricsStore.toPrometheusText();
    expect(text).toContain('# HELP feedguard_last_update_seconds');
    expect(text).toContain('feedguard_last_update_seconds 0');
  });

  it('updates and exposes feed metrics', () => {
    metricsStore.updateFeed({
      target: { name: 'ETH/USD', proxyAddress: '0x1234', chain: 'ethereum' },
      description: 'ETH / USD',
      decimals: 8,
      aggregator: '0x5678',
      roundId: '42',
      updatedAt: Math.floor(Date.now() / 1000) - 120,
      answer: '180050000000',
      staleness: {
        description: 'ETH / USD',
        heartbeat: 3600,
        age: 120,
        status: 'healthy',
        updatedAt: Math.floor(Date.now() / 1000) - 120,
      },
      timestamp: Date.now(),
    });

    const text = metricsStore.toPrometheusText();
    expect(text).toContain('feedguard_feed_heartbeat_seconds');
    expect(text).toContain('feedguard_feed_status');
    expect(text).toContain('chain="ethereum"');
    expect(text).toContain('name="ETH/USD"');
  });

  it('updates and exposes sequencer metrics', () => {
    metricsStore.updateSequencer({
      chain: 'arbitrum',
      isUp: true,
      rawAnswer: 1,
      updatedAt: Math.floor(Date.now() / 1000) - 60,
      age: 60,
    });

    const text = metricsStore.toPrometheusText();
    expect(text).toContain('feedguard_sequencer_up');
    expect(text).toContain('chain="arbitrum"');
    expect(text).toContain('1');
  });

  it('updates multiple feeds at once', () => {
    metricsStore.updateFeeds([
      {
        target: { name: 'A', proxyAddress: '0x1', chain: 'eth' },
        description: 'A Feed',
        decimals: 8,
        aggregator: '0x2',
        roundId: '1',
        updatedAt: 1,
        answer: '1',
        staleness: { description: 'A Feed', heartbeat: 3600, age: 1, status: 'healthy', updatedAt: 1 },
        timestamp: 1,
      },
      {
        target: { name: 'B', proxyAddress: '0x3', chain: 'eth' },
        description: 'B Feed',
        decimals: 8,
        aggregator: '0x4',
        roundId: '2',
        updatedAt: 1,
        answer: '2',
        staleness: { description: 'B Feed', heartbeat: 3600, age: 2, status: 'warning', updatedAt: 1 },
        timestamp: 1,
      },
    ]);

    const text = metricsStore.toPrometheusText();
    expect(text).toContain('feedguard_feeds_total 2');
    expect(text).toContain('feedguard_feeds_healthy 1');
    expect(text).toContain('feedguard_feeds_warning 1');
  });

  it('resets all metrics', () => {
    metricsStore.updateFeed({
      target: { name: 'ETH/USD', proxyAddress: '0x1', chain: 'eth' },
      description: 'ETH/USD',
      decimals: 8,
      aggregator: '0x2',
      roundId: '1',
      updatedAt: 1,
      answer: '1',
      staleness: { description: 'ETH/USD', heartbeat: 3600, age: 1, status: 'healthy', updatedAt: 1 },
      timestamp: 1,
    });

    metricsStore.reset();
    const text = metricsStore.toPrometheusText();
    expect(text).toContain('feedguard_last_update_seconds 0');
    expect(text).not.toContain('feedguard_feed_heartbeat_seconds');
  });
});
