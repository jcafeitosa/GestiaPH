import type { ComputerUseState, MacPermissionId } from "@gestiaph/contracts/ipc";
import { onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ComputerUseSetup } from "../src/features/computer-use/ComputerUseSetup";
import { createMockGestiaPH } from "./mock-gestiaph";

function permissions(granted: readonly MacPermissionId[]): ComputerUseState["permissions"] {
  return (["screen-recording", "accessibility"] as const).map((id) => ({ id, granted: granted.includes(id) }));
}

const permissionsRequired: ComputerUseState = {
  status: "permissions-required",
  permissions: permissions([]),
  message: null,
};

function MockedSetup(props: { variant: "compact" | "settings"; state?: ComputerUseState; error?: Error; loading?: boolean }) {
  const previousApi = window.gestiaph;
  const mock = createMockGestiaPH();
  mock.api.computerUse.getState = props.loading
    ? () => new Promise(() => undefined)
    : props.error
      ? async () => {
          throw props.error;
        }
      : async () => props.state ?? permissionsRequired;
  window.gestiaph = mock.api;
  onCleanup(() => {
    mock.dispose();
    window.gestiaph = previousApi;
  });
  return (
    <main class="foundation-story foundation-interaction-stage">
      <ComputerUseSetup variant={props.variant} />
    </main>
  );
}

const meta = {
  title: "Settings/ComputerUseSetup",
  component: ComputerUseSetup,
  args: { variant: "compact" },
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof ComputerUseSetup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PermissionsRequired: Story = {
  render: (args) => <MockedSetup variant={args.variant} />,
};

export const PartlyGranted: Story = {
  render: (args) => (
    <MockedSetup variant={args.variant} state={{ ...permissionsRequired, permissions: permissions(["screen-recording"]) }} />
  ),
};

export const Ready: Story = {
  render: (args) => (
    <MockedSetup
      variant={args.variant}
      state={{ status: "ready", permissions: permissions(["screen-recording", "accessibility"]), message: null }}
    />
  ),
};

export const RestartRequired: Story = {
  render: (args) => (
    <MockedSetup
      variant={args.variant}
      state={{
        status: "restart-required",
        permissions: permissions(["screen-recording", "accessibility"]),
        message: null,
      }}
    />
  ),
};

export const Loading: Story = {
  render: (args) => <MockedSetup variant={args.variant} loading />,
};

export const DriverMissing: Story = {
  render: (args) => (
    <MockedSetup
      variant={args.variant}
      state={{
        status: "driver-missing",
        permissions: permissions([]),
        message: "This build of GestiaPH carries no Computer Use driver.",
      }}
    />
  ),
};

export const ReadyWithoutPermissions: Story = {
  render: (args) => <MockedSetup variant={args.variant} state={{ status: "ready", permissions: [], message: null }} />,
};

export const ReadyWithoutInput: Story = {
  render: (args) => (
    <MockedSetup
      variant={args.variant}
      state={{
        status: "ready",
        permissions: [],
        message:
          "On this desktop, GestiaPH cannot type or click in other apps. For tasks on websites, ask the agent to use the GestiaPH browser.",
      }}
    />
  ),
};

export const Failure: Story = {
  render: (args) => <MockedSetup variant={args.variant} error={new Error("GestiaPH could not check Computer Use.")} />,
};
