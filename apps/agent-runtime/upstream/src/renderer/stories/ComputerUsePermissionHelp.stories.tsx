import type { ComputerUseState, MacPermissionId } from "@gestiaph/contracts/ipc";
import { onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ComputerUsePermissionHelp } from "../src/features/computer-use/ComputerUsePermissionHelp";
import { createMockGestiaPH } from "./mock-gestiaph";

function state(granted: readonly MacPermissionId[]): ComputerUseState {
  return {
    status: granted.length === 2 ? "ready" : "permissions-required",
    permissions: (["screen-recording", "accessibility"] as const).map((id) => ({ id, granted: granted.includes(id) })),
    message: null,
  };
}

function MockedHelp(props: {
  permission: MacPermissionId;
  granted?: readonly MacPermissionId[];
  app?: string | null;
  sunshine?: boolean;
}) {
  const previousApi = window.gestiaph;
  const mock = createMockGestiaPH();
  mock.api.computerUse.getState = async () => state(props.granted ?? []);
  const name = props.app === undefined ? "Electron" : props.app;
  mock.api.computerUse.getPermissionApp = async () => (name ? { name, iconDataUrl: null } : null);
  window.gestiaph = mock.api;
  onCleanup(() => {
    mock.dispose();
    window.gestiaph = previousApi;
  });
  return <ComputerUsePermissionHelp permission={props.permission} sunshine={props.sunshine} />;
}

const meta = {
  title: "Settings/ComputerUsePermissionHelp",
  component: ComputerUsePermissionHelp,
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof ComputerUsePermissionHelp>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ScreenRecording: Story = {
  args: { permission: "screen-recording" },
  render: (args) => <MockedHelp {...args} />,
};

export const Accessibility: Story = {
  args: { permission: "accessibility" },
  render: (args) => <MockedHelp {...args} />,
};

export const Granted: Story = {
  args: { permission: "accessibility" },
  render: (args) => <MockedHelp {...args} granted={["accessibility"]} />,
};

export const WithoutApplication: Story = {
  args: { permission: "screen-recording" },
  render: (args) => <MockedHelp {...args} app={null} />,
};

export const Sunshine: Story = {
  args: { permission: "accessibility", sunshine: true },
  render: (args) => <MockedHelp {...args} app="Sunshine" />,
};
