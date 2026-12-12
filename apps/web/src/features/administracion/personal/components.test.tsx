// M52 personal: render estático de las tablas (sin DOM); el comportamiento interactivo vive en logic.test.ts.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import type { StaffAssignmentDto } from "@gestiaph/contracts/staff";
import { personalEs } from "@/locales/es-CO/personal.ts";
import { AssignmentsTable } from "./AssignmentsTable.tsx";
import { StaffTable } from "./StaffTable.tsx";
import type { StaffListItem } from "./logic.ts";

const ITEM: StaffListItem = {
  id: "7d1c4b2e-1f0a-4c3b-9a8e-2b5d6e7f8a90",
  fullName: "Carlos Gómez",
  document: "CC ••••4050",
  employment: "Directa",
  team: "Operativo",
  role: "Vigilante",
  supervisor: "Ana Ruiz",
  validFrom: "2026-01-15",
  status: "active",
};

describe("StaffTable", () => {
  test("renders the seven columns in order with the es-CO headers", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StaffTable items={[ITEM]} />
      </MemoryRouter>,
    );
    const headers = Object.values(personalEs.list.columns);
    for (const header of headers) expect(html).toContain(`>${header}<`);
    const positions = headers.map((header) => html.indexOf(`>${header}<`));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  test("links the name to the ficha and shows the Colombian date and status", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StaffTable items={[ITEM]} />
      </MemoryRouter>,
    );
    expect(html).toContain(`href="/admin/personal/${ITEM.id}"`);
    expect(html).toContain(personalEs.assignmentStatus.active);
    expect(html).toContain("Carlos Gómez");
  });

  test("shows the document as type and mask only, and a fixed label when there is none", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StaffTable items={[ITEM, { ...ITEM, id: "other", fullName: "Ana", document: null }]} />
      </MemoryRouter>,
    );
    expect(html).toContain("CC ••••4050");
    expect(html).toContain(personalEs.noDocument);
    expect(html).not.toContain("1020304050");
  });

  test("shows a dash for a person without a vigente assignment", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StaffTable items={[{ ...ITEM, team: null, role: null, supervisor: null, validFrom: null, status: null }]} />
      </MemoryRouter>,
    );
    expect(html).toContain(personalEs.noAssignment);
  });
});

describe("AssignmentsTable", () => {
  const open: StaffAssignmentDto = {
    id: "9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b",
    copropertyId: "0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
    staffId: ITEM.id,
    teamCode: "operativo",
    roleCode: "vigilante",
    supervisorStaffId: null,
    validFrom: "2026-01-15",
    validTo: null,
    status: "active",
  };
  const noop = () => {};

  test("shows the empty state when the person has no assignments", () => {
    const html = renderToStaticMarkup(
      <AssignmentsTable assignments={[]} staff={[]} roles={[]} finishingId={null} onFinish={noop} />,
    );
    expect(html).toContain(personalEs.detail.assignments.emptyMessage);
  });

  test("offers Finalizar asignación only for an open active assignment", () => {
    const openHtml = renderToStaticMarkup(
      <AssignmentsTable assignments={[open]} staff={[]} roles={[]} finishingId={null} onFinish={noop} />,
    );
    expect(openHtml).toContain(personalEs.detail.finish);

    const endedHtml = renderToStaticMarkup(
      <AssignmentsTable assignments={[{ ...open, validTo: "2026-06-30" }]} staff={[]} roles={[]} finishingId={null} onFinish={noop} />,
    );
    expect(endedHtml).not.toContain(personalEs.detail.finish);
    expect(endedHtml).toContain(personalEs.detail.ended);
  });
});
