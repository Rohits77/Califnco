import 'firebase/auth';

declare module 'firebase/auth' {
  /** React Native entry point export, omitted from the package's platform-neutral declarations. */
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): import('@firebase/auth').Persistence;
}
