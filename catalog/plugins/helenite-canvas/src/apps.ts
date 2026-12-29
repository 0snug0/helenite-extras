// The project's apps, as Helenite's app host lists them. All of it is absent when the host is off.
interface AppRow { id: string; name: string; icon: string }
interface AppsApi {
  list(): AppRow[];
  open(id: string, o?: { newTab?: boolean }): Promise<boolean>;
  onChange(cb: () => void): () => void;
}

const api = (): AppsApi | undefined => (window as unknown as { helenite?: { apps?: AppsApi } }).helenite?.apps;

export const apps = (): AppRow[] => [...(api()?.list() ?? [])].sort((a, b) => a.name.localeCompare(b.name));
export const appName = (id: string): string => api()?.list().find((a) => a.id === id)?.name ?? id;
export const openApp = async (id: string): Promise<boolean> => (await api()?.open(id, { newTab: true })) ?? false;
export const onAppsChange = (cb: () => void): (() => void) => api()?.onChange(cb) ?? (() => {});
