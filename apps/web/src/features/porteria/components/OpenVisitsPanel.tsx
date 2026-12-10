// Open visits at the gate, with the check-out action (POST /v1/porteria/visits/:id/check-out).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { porteriaEs } from "@/locales/es-CO/porteria.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { checkOutVisit, fetchOpenVisits, porteriaKeys, type OpenVisit } from "../api.ts";

type Props = {
	copropertyId: string | null;
	/** Unit id to unit code, for display only. */
	unitCodes: ReadonlyMap<string, string>;
};

export function OpenVisitsPanel({ copropertyId, unitCodes }: Props) {
	const queryClient = useQueryClient();
	const open = useQuery({
		queryKey: porteriaKeys.openVisits(copropertyId),
		queryFn: fetchOpenVisits,
		enabled: copropertyId !== null,
	});

	const checkOut = useMutation({
		mutationFn: (id: string) => checkOutVisit(id),
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: porteriaKeys.openVisits(copropertyId) });
		},
	});

	const items: OpenVisit[] = open.data ?? [];
	const pendingId = checkOut.isPending ? checkOut.variables : undefined;

	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle>{porteriaEs.openVisitsTitle}</CardTitle>
				<p className="text-sm text-muted-foreground">{porteriaEs.openVisitsDescription}</p>
			</CardHeader>
			<CardContent className="space-y-3">
				{open.isError ? (
					<Alert variant="destructive">
						<AlertDescription>{porteriaEs.openVisitsError}</AlertDescription>
					</Alert>
				) : null}
				{checkOut.isError ? (
					<Alert variant="destructive">
						<AlertDescription>{porteriaEs.openVisitCheckOutError}</AlertDescription>
					</Alert>
				) : null}
				{!open.isError && !open.isPending && items.length === 0 ? (
					<p className="text-sm text-muted-foreground">{porteriaEs.openVisitsEmpty}</p>
				) : null}
				<ul className="divide-y">
					{items.map((visit) => {
						const code = visit.unit_id ? unitCodes.get(visit.unit_id) : undefined;
						return (
							<li key={visit.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
								<div className="min-w-0">
									<p className="truncate font-medium">{visit.visitor_name}</p>
									<p className="truncate text-sm text-muted-foreground">
										{code ? porteriaEs.openVisitUnit(code) : porteriaEs.openVisitNoUnit}
										{visit.destination ? ` · ${visit.destination}` : ""}
									</p>
								</div>
								<Button
									type="button"
									variant="outline"
									className="min-h-11 sm:min-h-9"
									disabled={checkOut.isPending}
									onClick={() => checkOut.mutate(visit.id)}
								>
									{pendingId === visit.id ? porteriaEs.openVisitCheckOutPending : porteriaEs.openVisitCheckOut}
								</Button>
							</li>
						);
					})}
				</ul>
			</CardContent>
		</Card>
	);
}
