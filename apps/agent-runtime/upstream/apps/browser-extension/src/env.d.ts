interface ImportMetaEnv {
  readonly VITE_GESTIAPH_API_URL: string;
  readonly VITE_GESTIAPH_WEB_URL: string;
  readonly VITE_GESTIAPH_X_RULES_URL: string;
  readonly VITE_GESTIAPH_ANALYTICS_URL: string;
}

declare const __GESTIAPH_X_NOTES__: boolean;

declare var gestiaphRefs: Map<string, WeakRef<Element>> | undefined;
