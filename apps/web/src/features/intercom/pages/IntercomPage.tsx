import { useQuery } from "@tanstack/react-query";
import { LiveKitRoom, RoomAudioRenderer, VideoTrack, useLocalParticipant, useConnectionState, useTracks } from "@livekit/components-react";
import { ConnectionState, Track } from "livekit-client";
import { Mic, MicOff, PhoneOff } from "lucide-react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/ui/card.tsx";
import { requestCallToken } from "../api.ts";

// UI copy in es-CO (Colombia). Code stays in English.
const copy = {
  title: "Intercomunicador",
  description: "Conversación de voz con la unidad. El micrófono solo se activa con tu permiso.",
  connecting: "Conectando…",
  connected: "Conectado",
  reconnecting: "Reconectando…",
  disconnected: "Llamada finalizada",
  mute: "Silenciar",
  unmute: "Activar micrófono",
  leave: "Colgar",
  cameraOn: "Activar cámara",
  cameraOff: "Apagar cámara",
  error: "No fue posible iniciar la llamada. Intenta de nuevo.",
  retry: "Reintentar",
  back: "Volver",
};

export default function IntercomPage() {
  const { unitId = "" } = useParams();
  const navigate = useNavigate();
  const tokenQuery = useQuery({
    queryKey: ["intercom", unitId],
    queryFn: () => requestCallToken(unitId),
    enabled: unitId.length > 0,
    // A token lives 10 minutes (M65 §2). Never reuse it after that.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle>{copy.title}</CardTitle>
          <CardDescription>{copy.description}</CardDescription>
        </CardHeader>
        <CardContent>
          {tokenQuery.isPending && <p className="text-muted-foreground text-sm">{copy.connecting}</p>}
          {tokenQuery.isError && (
            <div className="flex flex-col gap-2">
              <p className="text-destructive text-sm" role="alert">{copy.error}</p>
              <Button variant="outline" onClick={() => tokenQuery.refetch()}>{copy.retry}</Button>
            </div>
          )}
          {tokenQuery.isSuccess && (
            <LiveKitRoom
              serverUrl={tokenQuery.data.url}
              token={tokenQuery.data.token}
              connect
              audio
              video={false}
              // Camera is opt-in per call (slice 3): the participant turns it on from the controls.
              onDisconnected={() => navigate(-1)}
            >
              <RoomAudioRenderer />
              <IntercomControls onLeave={() => navigate(-1)} />
            </LiveKitRoom>
          )}
        </CardContent>
        <CardFooter>
          <Button variant="ghost" onClick={() => navigate(-1)}>{copy.back}</Button>
        </CardFooter>
      </Card>
    </div>
  );
}

function IntercomControls({ onLeave }: { onLeave: () => void }) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const state = useConnectionState();
  const label =
    state === ConnectionState.Connected ? copy.connected
    : state === ConnectionState.Reconnecting ? copy.reconnecting
    : state === ConnectionState.Disconnected ? copy.disconnected
    : copy.connecting;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm" aria-live="polite">{label}</p>
      <CameraTiles />
      <div className="flex gap-2">
        <Button
          variant="secondary"
          onClick={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
          aria-pressed={isMicrophoneEnabled}
        >
          {isMicrophoneEnabled ? <Mic className="size-4" /> : <MicOff className="size-4" />}
          {isMicrophoneEnabled ? copy.mute : copy.unmute}
        </Button>
        <Button
          variant="secondary"
          onClick={() => localParticipant.setCameraEnabled(!isCameraEnabled)}
          aria-pressed={isCameraEnabled}
        >
          {isCameraEnabled ? copy.cameraOff : copy.cameraOn}
        </Button>
        <Button variant="destructive" onClick={onLeave}>
          <PhoneOff className="size-4" />
          {copy.leave}
        </Button>
      </div>
    </div>
  );
}

// Renders every camera track in the room, local and remote. Audio plays through RoomAudioRenderer.
function CameraTiles() {
  const cameraTracks = useTracks([Track.Source.Camera], { onlySubscribed: true });
  if (cameraTracks.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {cameraTracks.map((trackRef) => (
        <VideoTrack
          key={`${trackRef.participant.identity}-${trackRef.publication.trackSid}`}
          trackRef={trackRef}
          className="aspect-video w-full rounded-md bg-black object-cover"
        />
      ))}
    </div>
  );
}
