import { checkSequencerUptime, SequencerStatus, SEQUENCER_FEEDS } from '../sequencer';
import { ethers } from 'ethers';

describe('checkSequencerUptime', () => {
  it('returns up status when answer is 0', async () => {
    const mockContract = {
      latestRoundData: jest.fn().mockResolvedValue({
        answer: ethers.BigNumber.from(0),
        updatedAt: ethers.BigNumber.from(Math.floor(Date.now() / 1000) - 60),
        roundId: ethers.BigNumber.from(1),
        startedAt: ethers.BigNumber.from(1),
        answeredInRound: ethers.BigNumber.from(1),
      }),
    };
    const mockProvider = {} as ethers.providers.Provider;
    jest.spyOn(ethers, 'Contract').mockImplementationOnce(() => mockContract as any);

    const result = await checkSequencerUptime(mockProvider, 'arbitrum');
    expect(result.isUp).toBe(true);
    expect(result.chain).toBe('arbitrum');
    expect(result.rawAnswer).toBe(0);
  });

  it('returns down status when answer is 1', async () => {
    const mockContract = {
      latestRoundData: jest.fn().mockResolvedValue({
        answer: ethers.BigNumber.from(1),
        updatedAt: ethers.BigNumber.from(1),
        roundId: ethers.BigNumber.from(1),
        startedAt: ethers.BigNumber.from(1),
        answeredInRound: ethers.BigNumber.from(1),
      }),
    };
    const mockProvider = {} as ethers.providers.Provider;
    jest.spyOn(ethers, 'Contract').mockImplementationOnce(() => mockContract as any);

    const result = await checkSequencerUptime(mockProvider, 'arbitrum');
    expect(result.isUp).toBe(false);
  });

  it('handles unknown chain', async () => {
    const mockProvider = {} as ethers.providers.Provider;
    const result = await checkSequencerUptime(mockProvider, 'unknown-chain');
    expect(result.isUp).toBe(false);
    expect(result.error).toContain('No sequencer feed configured');
  });

  it('handles contract errors gracefully', async () => {
    const mockContract = {
      latestRoundData: jest.fn().mockRejectedValue(new Error('Network error')),
    };
    const mockProvider = {} as ethers.providers.Provider;
    jest.spyOn(ethers, 'Contract').mockImplementationOnce(() => mockContract as any);

    const result = await checkSequencerUptime(mockProvider, 'arbitrum');
    expect(result.isUp).toBe(false);
    expect(result.error).toContain('Network error');
  });
});

describe('SEQUENCER_FEEDS', () => {
  it('has known feeds for arbitrum, optimism, and base', () => {
    expect(SEQUENCER_FEEDS['arbitrum']).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(SEQUENCER_FEEDS['optimism']).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(SEQUENCER_FEEDS['base']).toMatch(/^0x[a-fA-F0-9]{40}$/);
  });
});
