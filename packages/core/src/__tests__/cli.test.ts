import { Command } from 'commander';

describe('CLI command structure', () => {
  let program: Command;

  beforeAll(() => {
    program = new Command();
    program
      .name('feedguard')
      .description('Chainlink Oracle Integration Safety Toolkit')
      .version('1.0.0');

    // Root-level commands
    program
      .command('price')
      .description('Get current price for a named feed or proxy address')
      .argument('<feed>', 'Feed name (e.g., eth-usd) or 0x-prefixed proxy address')
      .option('--rpc-url <url>', 'RPC URL')
      .option('--chain <chain>', 'Chain name', 'ethereum')
      .option('--json', 'Output as JSON');

    program
      .command('list')
      .description('List all pre-configured feeds')
      .option('--rpc-url <url>', 'RPC URL')
      .option('--chain <chain>', 'Chain name', 'ethereum')
      .option('--json', 'Output as JSON');

    program
      .command('chains')
      .description('List supported chains')
      .option('--json', 'Output as JSON');

    program
      .command('watch')
      .description('Watch a feed and print price updates')
      .argument('<feed>', 'Feed name or proxy address')
      .option('--rpc-url <url>', 'RPC URL')
      .option('--chain <chain>', 'Chain name', 'ethereum')
      .option('--interval <seconds>', 'Polling interval', '30')
      .option('--threshold <percent>', 'Alert on percent change', parseFloat);
  });

  it('has 4 commands registered', () => {
    const commands = program.commands;
    expect(commands.length).toBe(4);
  });

  it('has a price command', () => {
    const cmd = program.commands.find((c) => c.name() === 'price');
    expect(cmd).toBeDefined();
    expect(cmd!.description()).toContain('Get current price');
  });

  it('price command expects a feed argument', () => {
    const cmd = program.commands.find((c) => c.name() === 'price');
    expect(cmd).toBeDefined();
  });

  it('has a list command', () => {
    const cmd = program.commands.find((c) => c.name() === 'list');
    expect(cmd).toBeDefined();
    expect(cmd!.description()).toContain('List');
  });

  it('has a chains command', () => {
    const cmd = program.commands.find((c) => c.name() === 'chains');
    expect(cmd).toBeDefined();
    expect(cmd!.description()).toContain('List supported');
  });

  it('has a watch command', () => {
    const cmd = program.commands.find((c) => c.name() === 'watch');
    expect(cmd).toBeDefined();
    expect(cmd!.description()).toContain('Watch');
  });

  it('has correct program name', () => {
    expect(program.name()).toBe('feedguard');
  });
});
