// window.gestiaph belongs in the application adapter.
export const documentation = "window.gestiaph";
export const viewport = () => window.innerWidth;
export const platformAction = (props: { gestiaph: () => void }) => props.gestiaph();
