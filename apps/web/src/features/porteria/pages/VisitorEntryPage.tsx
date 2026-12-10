import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from "react";
import type { IdDocumentResult } from "@gestiaph/contracts/id-document";
import { errorMessage } from "@/api/client.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { FormField } from "@/components/app/FormField";
import { PageHeader } from "@/components/app/PageHeader";
import {
	useIdDocumentCapture,
	type CameraError,
	type IdDocumentSource,
	type MrzFailure,
} from "@/hooks/use-id-document-capture.ts";
import {
	fetchAllUnits,
	unitsQueryKey,
	type Unit,
} from "@/features/directorio/unidades-api.ts";
import {
	idDocumentErrorMessage,
	idDocumentMessages,
} from "@/lib/id-document/messages.ts";
import { porteriaEs } from "@/locales/es-CO/porteria.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Button } from "@/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/ui/card";
import { Input } from "@/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/ui/select";
import { registerWalkInVisit } from "../api.ts";
import { OpenVisitsPanel } from "../components/OpenVisitsPanel.tsx";
import { WalkInQueue } from "../entry/walk-in-queue.ts";
import { submitVisitorEntry } from "../entry/visitor-entry-submit.ts";
import {
	draftFromScan,
	emptyDraft,
	ENTRY_LIMITS,
	isRetryableSubmitError,
	maskDocumentNumber,
	newClientEventId,
	type EntryDraft,
	type EntryField,
} from "../entry/visitor-entry-model.ts";

type Notice = { tone: "ok" | "warn" | "error"; text: string };

function captureFailureMessage(failure: MrzFailure | CameraError): string {
	switch (failure) {
		case "unsupported":
			return idDocumentMessages.cameraUnsupported;
		case "permission":
			return idDocumentMessages.cameraPermission;
		case "start_failed":
			return idDocumentMessages.cameraStartFailed;
		case "engine":
			return idDocumentMessages.mrzEngineFailed;
		case "timeout":
		case "max_attempts":
			return idDocumentMessages.mrzTimeout;
		case "bad_check_digit":
		case "malformed":
		case "unsupported_format":
			return idDocumentErrorMessage(failure);
	}
}

export default function VisitorEntryPage() {
	const membership = useActiveMembership();
	const copropertyId = useActiveCopropertyId();
	const roles = membership.active?.roles ?? [];
	// The walk-in endpoint accepts portería and admin only (canRegisterEntry in the API).
	const canRegister = roles.includes("porteria") || roles.includes("admin_ph");

	const [draft, setDraft] = useState<EntryDraft | null>(null);
	const [editing, setEditing] = useState(false);
	const [errors, setErrors] = useState<EntryField[]>([]);
	const [scanError, setScanError] = useState<string | null>(null);
	const [notice, setNotice] = useState<Notice | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [queueSize, setQueueSize] = useState(0);
	const [queue] = useState(() => new WalkInQueue());

	const units = useQuery({
		queryKey: unitsQueryKey(copropertyId),
		queryFn: fetchAllUnits,
		enabled: canRegister && copropertyId !== null,
	});

	const unitCodes = useMemo(
		() => new Map((units.data ?? []).map((unit) => [unit.id, unit.unitCode])),
		[units.data],
	);

	const handleScan = useCallback(
		(result: IdDocumentResult, source: IdDocumentSource) => {
			if (!result.ok) {
				setScanError(idDocumentErrorMessage(result.error));
				return;
			}
			setScanError(null);
			setErrors([]);
			setEditing(false);
			setNotice(null);
			setDraft(draftFromScan(result.record, source));
		},
		[],
	);

	// The reader listens only while no entry is on screen, so typing in the form can never be read as a scan.
	const capture = useIdDocumentCapture({
		enabled: canRegister && draft === null,
		onResult: handleScan,
	});
	const { stopCamera } = capture;

	const clearScreen = useCallback(() => {
		setDraft(null);
		setEditing(false);
		setErrors([]);
		setScanError(null);
		stopCamera();
	}, [stopCamera]);

	const flush = useCallback(async () => {
		const result = await queue.flush(
			registerWalkInVisit,
			isRetryableSubmitError,
		);
		setQueueSize(result.pending);
		if (result.dropped > 0)
			setNotice({ tone: "error", text: porteriaEs.entryQueueRejected });
		else if (result.sent > 0)
			setNotice({ tone: "ok", text: porteriaEs.entrySubmitDone });
	}, [queue]);

	useEffect(() => {
		const onOnline = () => void flush();
		window.addEventListener("online", onOnline);
		return () => window.removeEventListener("online", onOnline);
	}, [flush]);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (draft === null || submitting) return;
		setNotice(null);
		setSubmitting(true);
		try {
			const outcome = await submitVisitorEntry(draft, {
				send: registerWalkInVisit,
				queue,
				isOnline: () => navigator.onLine,
				newId: newClientEventId,
			});
			switch (outcome.kind) {
				case "invalid":
					setErrors(outcome.errors);
					return;
				case "done":
					clearScreen();
					setNotice({ tone: "ok", text: porteriaEs.entrySubmitDone });
					return;
				case "queued":
					clearScreen();
					setQueueSize(queue.size);
					setNotice({ tone: "warn", text: porteriaEs.entryQueued });
					return;
				case "rejected":
					setNotice({ tone: "error", text: errorMessage(outcome.error) });
					return;
			}
		} finally {
			setSubmitting(false);
		}
	}

	function updateDraft(patch: Partial<EntryDraft>) {
		setDraft((current) =>
			current === null ? current : { ...current, ...patch },
		);
	}

	if (!canRegister) {
		return (
			<div className="space-y-6">
				<PageHeader
					title={porteriaEs.entryTitle}
					description={porteriaEs.entryDescription}
				/>
				<Alert>
					<AlertDescription>{porteriaEs.entryNoAccess}</AlertDescription>
				</Alert>
			</div>
		);
	}

	const showPreview = draft !== null && draft.source !== "manual" && !editing;
	const captureError =
		capture.mrzStatus === "failed" && capture.mrzFailure !== null
			? captureFailureMessage(capture.mrzFailure)
			: capture.cameraError !== null
				? captureFailureMessage(capture.cameraError)
				: null;
	const readingBusy =
		capture.mrzStatus === "loading" || capture.mrzStatus === "reading";

	return (
		<div className="space-y-6">
			<PageHeader
				title={porteriaEs.entryTitle}
				description={porteriaEs.entryDescription}
			/>

			{queueSize > 0 ? (
				<Alert>
					<AlertDescription className="flex flex-wrap items-center justify-between gap-3">
						<span>{porteriaEs.entryQueuePending(queueSize)}</span>
						<Button
							type="button"
							variant="outline"
							className="min-h-11 sm:min-h-9"
							onClick={() => void flush()}
						>
							{porteriaEs.entryQueueRetry}
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			{notice ? (
				<Alert
					variant={notice.tone === "error" ? "destructive" : "default"}
					role="status"
				>
					<AlertDescription>{notice.text}</AlertDescription>
				</Alert>
			) : null}

			<div className="grid gap-6 lg:grid-cols-3">
				<Card className="min-w-0 lg:col-span-1">
					<CardHeader>
						<CardTitle>{porteriaEs.entryReadTitle}</CardTitle>
						<CardDescription>{porteriaEs.entryReadDescription}</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						<p className="text-sm text-muted-foreground">
							{idDocumentMessages.keyboardHint}
						</p>

						{scanError ? (
							<Alert variant="destructive">
								<AlertDescription>{scanError}</AlertDescription>
							</Alert>
						) : null}

						<video
							ref={capture.videoRef}
							muted
							playsInline
							aria-label={porteriaEs.entryVideoLabel}
							className={
								capture.cameraActive
									? "aspect-video w-full rounded-md bg-black object-cover"
									: "hidden"
							}
						/>
						{capture.cameraActive ? (
							<p className="text-sm text-muted-foreground">
								{porteriaEs.entryCameraActive}
							</p>
						) : null}

						<div className="grid gap-2">
							{capture.cameraSupport === "checking" ? (
								<p className="text-sm text-muted-foreground">
									{idDocumentMessages.cameraChecking}
								</p>
							) : capture.cameraSupport === "unsupported" ? (
								<p className="text-sm text-muted-foreground">
									{idDocumentMessages.cameraUnsupported}
								</p>
							) : (
								<Button
									type="button"
									variant="outline"
									className="min-h-11 sm:min-h-9"
									onClick={() =>
										capture.cameraActive
											? stopCamera()
											: void capture.startCamera()
									}
								>
									{capture.cameraActive
										? porteriaEs.entryCameraClose
										: porteriaEs.entryCameraOpen}
								</Button>
							)}
							{capture.mrzSupport ? (
								<Button
									type="button"
									variant="outline"
									className="min-h-11 sm:min-h-9"
									disabled={readingBusy}
									onClick={() => void capture.startMrzRead()}
								>
									{porteriaEs.entryMrzStart}
								</Button>
							) : null}
							{capture.mrzStatus === "loading" ? (
								<p className="text-sm text-muted-foreground">
									{idDocumentMessages.mrzLoading}
								</p>
							) : null}
							{capture.mrzStatus === "reading" ? (
								<p className="text-sm text-muted-foreground">
									{idDocumentMessages.mrzReading}
								</p>
							) : null}
							{captureError ? (
								<Alert variant="destructive">
									<AlertDescription>{captureError}</AlertDescription>
								</Alert>
							) : null}
							<Button
								type="button"
								variant="ghost"
								className="min-h-11 sm:min-h-9"
								disabled={draft !== null}
								onClick={() => {
									setNotice(null);
									setErrors([]);
									setEditing(true);
									setDraft(emptyDraft("manual"));
								}}
							>
								{porteriaEs.entryManualStart}
							</Button>
						</div>
					</CardContent>
				</Card>

				<Card className="min-w-0 lg:col-span-2">
					<CardHeader>
						<CardTitle>
							{showPreview
								? porteriaEs.entryPreviewTitle
								: porteriaEs.entryTitle}
						</CardTitle>
						{showPreview ? (
							<CardDescription>{porteriaEs.entryPreviewHint}</CardDescription>
						) : null}
					</CardHeader>
					<CardContent>
						{draft === null ? (
							<p className="text-sm text-muted-foreground">
								{porteriaEs.entryIdleHint}
							</p>
						) : (
							<form className="space-y-4" onSubmit={handleSubmit} noValidate>
								{showPreview ? (
									<dl className="grid gap-3 rounded-md border p-4 text-sm sm:grid-cols-2">
										<div>
											<dt className="text-muted-foreground">
												{porteriaEs.entryFieldName}
											</dt>
											<dd className="font-medium">{draft.visitorName}</dd>
										</div>
										<div>
											<dt className="text-muted-foreground">
												{porteriaEs.entryFieldDocNumber}
											</dt>
											<dd className="font-medium">
												{porteriaEs.entryDocTypeCC}{" "}
												{maskDocumentNumber(draft.documentNumber)}
											</dd>
										</div>
										<div className="flex flex-wrap gap-2 sm:col-span-2">
											<Button
												type="button"
												variant="outline"
												className="min-h-11 sm:min-h-9"
												onClick={() => setEditing(true)}
											>
												{porteriaEs.entryEdit}
											</Button>
											<Button
												type="button"
												variant="ghost"
												className="min-h-11 sm:min-h-9"
												onClick={clearScreen}
											>
												{porteriaEs.entryDiscard}
											</Button>
										</div>
									</dl>
								) : (
									<IdentityFields
										draft={draft}
										errors={errors}
										onChange={updateDraft}
									/>
								)}

								<UnitFields
									draft={draft}
									errors={errors}
									units={units.data ?? []}
									unitsPending={units.isPending && copropertyId !== null}
									unitsFailed={units.isError}
									onChange={updateDraft}
								/>

								<Button
									type="submit"
									className="min-h-11 w-full sm:min-h-9"
									disabled={submitting}
								>
									{submitting
										? porteriaEs.entrySubmitPending
										: porteriaEs.entrySubmit}
								</Button>
							</form>
						)}
					</CardContent>
				</Card>
			</div>

			<OpenVisitsPanel copropertyId={copropertyId} unitCodes={unitCodes} />
		</div>
	);
}

function IdentityFields({
	draft,
	errors,
	onChange,
}: {
	draft: EntryDraft;
	errors: EntryField[];
	onChange: (patch: Partial<EntryDraft>) => void;
}) {
	const baseId = useId();
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			<FormField
				id={`${baseId}-name`}
				label={porteriaEs.entryFieldName}
				error={
					errors.includes("visitorName")
						? porteriaEs.entryErrorVisitorName
						: undefined
				}
			>
				{(control) => (
					<Input
						{...control}
						autoComplete="off"
						maxLength={ENTRY_LIMITS.visitorName}
						value={draft.visitorName}
						onChange={(event) => onChange({ visitorName: event.target.value })}
					/>
				)}
			</FormField>
			<FormField id={`${baseId}-doctype`} label={porteriaEs.entryFieldDocType}>
				{(control) => (
					<Input
						{...control}
						value={porteriaEs.entryDocTypeCC}
						readOnly
						disabled
					/>
				)}
			</FormField>
			<FormField
				id={`${baseId}-doc`}
				label={porteriaEs.entryFieldDocNumber}
				error={
					errors.includes("documentNumber")
						? porteriaEs.entryErrorDocumentNumber
						: undefined
				}
			>
				{(control) => (
					<Input
						{...control}
						inputMode="numeric"
						autoComplete="off"
						maxLength={10}
						value={draft.documentNumber}
						onChange={(event) =>
							onChange({
								documentNumber: event.target.value.replace(/\D/g, ""),
							})
						}
					/>
				)}
			</FormField>
		</div>
	);
}

function UnitFields({
	draft,
	errors,
	units,
	unitsPending,
	unitsFailed,
	onChange,
}: {
	draft: EntryDraft;
	errors: EntryField[];
	units: Unit[];
	unitsPending: boolean;
	unitsFailed: boolean;
	onChange: (patch: Partial<EntryDraft>) => void;
}) {
	const baseId = useId();
	const unitPlaceholder = unitsPending
		? porteriaEs.entryUnitsLoading
		: units.length === 0
			? porteriaEs.entryUnitsEmpty
			: porteriaEs.entryUnitPlaceholder;
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			{unitsFailed ? (
				<Alert variant="destructive" className="sm:col-span-2">
					<AlertDescription>{porteriaEs.entryUnitsError}</AlertDescription>
				</Alert>
			) : null}
			<FormField
				id={`${baseId}-unit`}
				label={porteriaEs.entryFieldUnit}
				error={
					errors.includes("unitId") ? porteriaEs.entryErrorUnit : undefined
				}
			>
				{(control) => (
					<Select
						value={draft.unitId || undefined}
						onValueChange={(value) => onChange({ unitId: value })}
					>
						<SelectTrigger
							id={control.id}
							aria-describedby={control["aria-describedby"]}
							aria-invalid={control["aria-invalid"]}
							className="h-11 w-full sm:h-9"
						>
							<SelectValue placeholder={unitPlaceholder} />
						</SelectTrigger>
						<SelectContent>
							{units.map((unit) => (
								<SelectItem key={unit.id} value={unit.id}>
									{unit.unitCode}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</FormField>
			<FormField
				id={`${baseId}-destination`}
				label={porteriaEs.entryFieldDestination}
				hint={porteriaEs.entryDestinationHint}
				error={
					errors.includes("destination")
						? porteriaEs.entryErrorDestination
						: undefined
				}
			>
				{(control) => (
					<Input
						{...control}
						autoComplete="off"
						maxLength={ENTRY_LIMITS.destination}
						value={draft.destination}
						onChange={(event) => onChange({ destination: event.target.value })}
					/>
				)}
			</FormField>
		</div>
	);
}
