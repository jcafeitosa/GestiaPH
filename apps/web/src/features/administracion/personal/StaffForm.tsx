import { useState, type FormEvent } from "react";
import { STAFF_DOCUMENT_TYPES, type StaffRoleDto, type StaffTeamDto } from "@gestiaph/contracts/staff";
import { FormField } from "@/components/app/FormField.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { personalEs, type PersonalFormErrorKey } from "@/locales/es-CO/personal.ts";
import { Input } from "@/ui/input.tsx";
import { NativeSelect, NativeSelectOption } from "@/ui/native-select.tsx";
import { teamLabel, todayInBogota, rolesForTeam, validateNewStaff, roleLabel, type NewStaffErrors, type NewStaffValues } from "./logic.ts";
import type { StaffMemberOption } from "./api.ts";

const t = personalEs.form;

type Props = {
  teams: readonly StaffTeamDto[];
  roles: readonly StaffRoleDto[];
  supervisors: readonly StaffMemberOption[];
  pending: boolean;
  failure: string | null;
  onSubmit: (values: NewStaffValues) => void;
};

function initialValues(): NewStaffValues {
  return {
    fullName: "",
    countryCode: "CO",
    documentType: "",
    documentNumber: "",
    teamCode: "",
    roleCode: "",
    supervisorStaffId: "",
    validFrom: todayInBogota(),
  };
}

export function StaffForm({ teams, roles, supervisors, pending, failure, onSubmit }: Props) {
  const [values, setValues] = useState<NewStaffValues>(initialValues);
  const [errors, setErrors] = useState<NewStaffErrors>({});

  const update = <K extends keyof NewStaffValues>(key: K, value: NewStaffValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const teamRoles = rolesForTeam(roles, values.teamCode);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validateNewStaff(values);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit(values);
  };

  const errorText = (key: PersonalFormErrorKey) => (errors[key] ? t.errors[key] : undefined);

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
      <FormField id="personal-name" label={t.name} error={errorText("fullName")}>
        {(control) => (
          <Input
            {...control}
            autoComplete="off"
            maxLength={200}
            value={values.fullName}
            className="min-h-11 sm:min-h-9"
            onChange={(event) => update("fullName", event.target.value)}
          />
        )}
      </FormField>

      <FormField id="personal-document-type" label={t.documentType} error={errorText("documentType")}>
        {(control) => (
          <NativeSelect
            {...control}
            className="min-h-11 w-full sm:min-h-9"
            value={values.documentType}
            onChange={(event) => update("documentType", event.target.value)}
          >
            <NativeSelectOption value="">{t.choose}</NativeSelectOption>
            {STAFF_DOCUMENT_TYPES.map((type) => (
              <NativeSelectOption key={type} value={type}>
                {personalEs.documentTypes[type]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>

      <FormField id="personal-document-number" label={t.documentNumber} hint={t.documentHint} error={errorText("documentNumber")}>
        {(control) => (
          <Input
            {...control}
            autoComplete="off"
            maxLength={40}
            value={values.documentNumber}
            className="min-h-11 sm:min-h-9"
            onChange={(event) => update("documentNumber", event.target.value)}
          />
        )}
      </FormField>

      <FormField id="personal-country" label={t.country} hint={t.countryHint} error={errorText("countryCode")}>
        {(control) => (
          <Input
            {...control}
            maxLength={2}
            autoCapitalize="characters"
            value={values.countryCode}
            className="min-h-11 sm:min-h-9"
            onChange={(event) => update("countryCode", event.target.value.toUpperCase())}
          />
        )}
      </FormField>

      <FormField id="personal-team" label={t.team} error={errorText("teamCode")}>
        {(control) => (
          <NativeSelect
            {...control}
            className="min-h-11 w-full sm:min-h-9"
            value={values.teamCode}
            onChange={(event) => {
              update("teamCode", event.target.value);
              update("roleCode", "");
            }}
          >
            <NativeSelectOption value="">{t.choose}</NativeSelectOption>
            {teams.map((team) => (
              <NativeSelectOption key={team.teamCode} value={team.teamCode}>
                {teamLabel(team)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>

      <FormField id="personal-role" label={t.role} hint={t.roleHint} error={errorText("roleCode")}>
        {(control) => (
          <NativeSelect
            {...control}
            className="min-h-11 w-full sm:min-h-9"
            value={values.roleCode}
            disabled={!values.teamCode || teamRoles.length === 0}
            onChange={(event) => update("roleCode", event.target.value)}
          >
            <NativeSelectOption value="">{t.choose}</NativeSelectOption>
            {teamRoles.map((role) => (
              <NativeSelectOption key={role.roleCode} value={role.roleCode}>
                {roleLabel(roles, role.roleCode)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>

      <FormField id="personal-supervisor" label={t.supervisor} hint={t.supervisorHint}>
        {(control) => (
          <NativeSelect
            {...control}
            className="min-h-11 w-full sm:min-h-9"
            value={values.supervisorStaffId}
            onChange={(event) => update("supervisorStaffId", event.target.value)}
          >
            <NativeSelectOption value="">{personalEs.noSupervisor}</NativeSelectOption>
            {supervisors.map((person) => (
              <NativeSelectOption key={person.id} value={person.id}>
                {person.fullName}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>

      <FormField id="personal-valid-from" label={t.validFrom} error={errorText("validFrom")}>
        {(control) => (
          <Input
            {...control}
            type="date"
            value={values.validFrom}
            className="min-h-11 sm:min-h-9"
            onChange={(event) => update("validFrom", event.target.value)}
          />
        )}
      </FormField>

      {failure ? <StateMessage variant="error" message={failure} /> : null}

      <div>
        <SubmitButton
          className="min-h-11 sm:min-h-8"
          pending={pending}
          done={false}
          pendingLabel={t.pending}
          doneLabel={t.done}
        >
          {t.submit}
        </SubmitButton>
      </div>
    </form>
  );
}
