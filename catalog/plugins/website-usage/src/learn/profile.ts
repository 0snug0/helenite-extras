// Reads, writes and removes the learning files in the vault folder, and turns a samples file into a profile.
import { LEARN, LEARNING_FOLDER, PROFILES_FOLDER, USAGE_FOLDER, parseProfile, parseProgress, parseSamples, profileFileName, progressFileName, samplesFileName, serializeProfile, type LearnProgress, type Profile, type UsageConfig } from '@helenite/usage-schema';
import { scoreSamples } from './score';
import type { FileAdapter } from '../store';

export type LearnPhase = 'learning' | 'review' | 'active';

export class ProfileStore {
  constructor(private fs: FileAdapter, private folder = USAGE_FOLDER) {}

  private learn = (name: string) => `${this.folder}/${LEARNING_FOLDER}/${name}`;
  private prof = (domain: string) => `${this.folder}/${PROFILES_FOLDER}/${profileFileName(domain)}`;

  private async readIf(path: string): Promise<string | null> {
    return (await this.fs.exists(path)) ? this.fs.read(path) : null;
  }
  private async removeIf(path: string): Promise<void> {
    if (await this.fs.exists(path)) await this.fs.remove(path);
  }

  async profile(domain: string): Promise<Profile | null> {
    return parseProfile(await this.readIf(this.prof(domain)));
  }
  async progress(domain: string): Promise<LearnProgress | null> {
    return parseProgress(await this.readIf(this.learn(progressFileName(domain))));
  }

  async saveProfile(p: Profile): Promise<void> {
    const dir = `${this.folder}/${PROFILES_FOLDER}`;
    if (!(await this.fs.exists(dir))) await this.fs.mkdir(dir);
    await this.fs.write(this.prof(p.domain), serializeProfile(p));
  }

  /** Switches one field of a profile on or off. */
  async toggle(domain: string, key: string, enabled: boolean): Promise<Profile | null> {
    const p = await this.profile(domain);
    if (!p) return null;
    const next = { ...p, fields: p.fields.map((f) => (f.key === key ? { ...f, enabled } : f)) };
    await this.saveProfile(next);
    return next;
  }

  async start(domain: string): Promise<Profile | null> {
    const p = await this.profile(domain);
    if (!p) return null;
    const next: Profile = { ...p, status: 'active' };
    await this.saveProfile(next);
    return next;
  }

  /**
   * Scores a finished samples file into a profile in review, then deletes the samples and progress files. `scored` when a
   * profile was written, `discarded` when there were too few samples to review, `none` when there is no samples file.
   */
  async scorePending(domain: string, now = Date.now()): Promise<'scored' | 'discarded' | 'none'> {
    const path = this.learn(samplesFileName(domain));
    const raw = await this.readIf(path);
    if (raw === null) return 'none';
    const file = parseSamples(raw);
    const enough = !!file && file.samples.length >= LEARN.minSamples;
    if (file && enough) await this.saveProfile(scoreSamples(domain, file.samples, now));
    await this.removeIf(path);
    await this.removeIf(this.learn(progressFileName(domain)));
    return enough ? 'scored' : 'discarded';
  }

  /** Deletes the profile, progress and samples for a site. */
  async discard(domain: string): Promise<void> {
    await this.removeIf(this.prof(domain));
    await this.removeIf(this.learn(samplesFileName(domain)));
    await this.removeIf(this.learn(progressFileName(domain)));
  }

  /** Every profile in the folder, by domain. */
  async all(): Promise<Profile[]> {
    const dir = `${this.folder}/${PROFILES_FOLDER}`;
    if (!(await this.fs.exists(dir))) return [];
    const out: Profile[] = [];
    for (const f of (await this.fs.list(dir)).files) {
      const p = parseProfile(await this.fs.read(f));
      if (p) out.push(p);
    }
    return out;
  }

  /** The phase of a site: learning while it is on the config's learn list, else by its profile. */
  async phase(domain: string, config: UsageConfig): Promise<{ phase: LearnPhase; profile: Profile | null; progress: LearnProgress | null } | null> {
    const profile = await this.profile(domain);
    if (config.learnSites.includes(domain) && !profile) return { phase: 'learning', profile: null, progress: await this.progress(domain) };
    return profile ? { phase: profile.status, profile, progress: null } : null;
  }
}
