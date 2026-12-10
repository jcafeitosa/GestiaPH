import type { AppLanguage } from "@gestiaph/i18n/languages";
import {
  Heading,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  SettingsSection,
} from "@gestiaph/ui";
import { LanguageSelect } from "@gestiaph/ui/features/settings/LanguageSelect";
import { createSignal } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const meta = {
  title: "Settings/Language",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function LanguageRow(props: { initial?: AppLanguage; disabled?: boolean }) {
  const [language, setLanguage] = createSignal<AppLanguage>(props.initial ?? "system");
  return (
    <ItemGroup class="settings-modal-card">
      <Item class="settings-modal-row">
        <ItemContent>
          <ItemTitle>Language</ItemTitle>
          <ItemDescription>GestiaPH shows menus, buttons and messages in this language.</ItemDescription>
        </ItemContent>
        <ItemActions>
          <LanguageSelect value={language()} onChange={setLanguage} disabled={props.disabled} />
        </ItemActions>
      </Item>
    </ItemGroup>
  );
}

export const Gallery: Story = {
  render: () => (
    <main class="foundation-story">
      <Heading as="h1" size="lg">
        Language
      </Heading>
      <div class="settings-story-panel">
        <SettingsSection title="Language">
          <LanguageRow />
        </SettingsSection>
        <SettingsSection title="Language, disabled">
          <LanguageRow initial="pt" disabled />
        </SettingsSection>
      </div>
    </main>
  ),
};

export const Expanded: Story = {
  render: () => (
    <main class="foundation-story">
      <div class="settings-story-panel">
        <SettingsSection title="Language">
          <LanguageRow initial="pt" />
        </SettingsSection>
      </div>
    </main>
  ),
};
