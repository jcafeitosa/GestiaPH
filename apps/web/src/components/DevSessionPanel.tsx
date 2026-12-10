import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { readDevUserId, writeDevUserId } from "@/api/dev-session";
import { DEV_AUTH_BYPASS } from "@/auth/dev-auth";
import { changeActiveCoproperty, getActiveCopropertyId } from "@/auth/active-coproperty";
import { esCO } from "@/locales/es-CO";
import { Button } from "@/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";

/** Renders only in development builds; production output carries no dev identity UI. */
export function DevSessionPanel() {
  if (!DEV_AUTH_BYPASS) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full justify-start min-h-11 md:min-h-9">
          {esCO.dev.open}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{esCO.consejo.devTitle}</DialogTitle>
          <DialogDescription>{esCO.dev.description}</DialogDescription>
        </DialogHeader>
        <DevSessionForm />
      </DialogContent>
    </Dialog>
  );
}

// Mounted when the dialog opens, so the fields reload the stored values on each open.
function DevSessionForm() {
  const t = esCO.consejo;
  const qc = useQueryClient();
  const [userId, setUserId] = useState(readDevUserId);
  const [copropertyId, setCopropertyId] = useState(() => getActiveCopropertyId() ?? "");
  const id = useId();
  const userInputId = `${id}-user`;
  const copropertyInputId = `${id}-coproperty`;

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        writeDevUserId(userId);
        changeActiveCoproperty(qc, copropertyId);
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor={userInputId}>{t.devUser}</Label>
        <Input
          id={userInputId}
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          autoComplete="off"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={copropertyInputId}>{t.devCoproperty}</Label>
        <Input
          id={copropertyInputId}
          value={copropertyId}
          onChange={(e) => setCopropertyId(e.target.value)}
          autoComplete="off"
        />
      </div>
      <DialogFooter>
        <Button type="submit" className="min-h-11 md:min-h-9">
          {t.saveDev}
        </Button>
      </DialogFooter>
    </form>
  );
}
