// Fetches mail in the background: on load, when helenite.app says something came, and every 5 minutes, since it can miss one.
import type PrivateMailPlugin from '../main';
import { Fetcher } from './fetcher';

const EVERY = 5 * 60_000;

export function setup(plugin: PrivateMailPlugin): void {
  const fetcher = new Fetcher(plugin.mailbox);
  plugin.fetcher = fetcher;
  plugin.register(() => fetcher.stop());
  plugin.register(plugin.mailbox.relay.onArrive(() => void fetcher.run()));
  plugin.registerInterval(window.setInterval(() => void fetcher.run(), EVERY));
  void fetcher.run();
}
