import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/update";

export const messages = {
  "error.update.unsupported": "As atualizações estão disponíveis nas versões instaladas para computador.",
  "error.update.notReady": "Nenhuma atualização está pronta para instalar.",
  "error.update.restartFailed": "O GestiaPH não conseguiu reiniciar para instalar a atualização.",
  "error.update.downloadStalled": "O download da atualização parou de responder. Tente novamente.",
  "error.update.downloadStopped":
    "O download da atualização parou. Verifique a conexão com a internet e tente novamente.",
  "error.update.installFailed":
    "Não foi possível instalar a atualização. Encerre e abra o GestiaPH novamente, depois tente outra vez.",
  "error.update.notInstalled": "A última reinicialização não instalou a atualização. Reinicie para tentar outra vez.",
  "error.update.notInstalledAgain":
    "A atualização não foi instalada outra vez. Reinicie para abrir a página de download e instale o GestiaPH por lá.",
  "error.update.needsAdministrator":
    "O GestiaPH não conseguiu instalar a atualização sozinho, porque o macOS pede uma senha de administrador para substituir o GestiaPH. Clique em Reiniciar neste computador e depois digite a senha.",
  "error.update.downloadFailed": "Não foi possível baixar a atualização. Tente novamente.",
  "error.update.checkFailed": "Não foi possível verificar se há atualizações. Tente novamente.",
  "error.update.checkStalled": "A verificação de atualizações parou de responder. Tente novamente.",
  "error.update.checkOffline":
    "Não foi possível acessar o serviço de atualizações. Verifique sua conexão com a internet e tente novamente.",
  "error.update.checkUnavailable":
    "O serviço de atualizações não respondeu. O GestiaPH tentará novamente automaticamente em alguns minutos.",
  "error.update.checkNoRelease":
    "Nenhuma atualização publicada foi encontrada para esta plataforma. O GestiaPH tentará novamente automaticamente em alguns minutos.",
  "error.update.managedByNix": "O Nix instala as atualizações desta cópia do GestiaPH. Atualize-a com o Nix.",
  "error.update.managedByHost":
    "As atualizações neste Mac são instaladas pelo computador anfitrião. A atualização permanece pronta para instalação até a manutenção do computador anfitrião ser executada.",
  "error.update.siblingSession":
    "Outra sessão do GestiaPH ainda está em execução neste aplicativo. Encerre o GestiaPH em todas as outras contas de usuário do macOS e instale a atualização novamente.",
  "error.update.siblingSessionSameAccount":
    "Outro processo do GestiaPH ainda está rodando nesta conta de usuário. Feche-o e instale a atualização de novo.",
  "error.update.siblingCheckFailed":
    "Não foi possível verificar outras sessões do GestiaPH. Tente novamente antes de instalar.",
  "error.update.readOnlyLocation":
    "O GestiaPH não consegue instalar atualizações deste local. Encerre o GestiaPH. No Finder, arraste o GestiaPH para a pasta Aplicativos (se ele já estiver lá, arraste-o para fora e de volta). Depois, abra o GestiaPH e instale a atualização novamente.",
  "error.update.appImageMissing":
    "O GestiaPH não pode instalar a atualização porque o arquivo AppImage dele foi movido, renomeado ou substituído. Feche o GestiaPH e abra o arquivo AppImage novamente.",
  "error.update.appImageReadOnly":
    "O GestiaPH não pode instalar atualizações na pasta do arquivo AppImage dele. Feche o GestiaPH, mova o arquivo AppImage para uma pasta dentro da sua pasta pessoal, abra-o e instale a atualização novamente.",
  "error.update.remoteDisabled":
    "As atualizações feitas por administradores do servidor estão desativadas neste computador.",
  "error.update.restartStarted": "O GestiaPH já está reiniciando para instalar a atualização.",
  "error.update.alreadyRestarting": "O GestiaPH já está reiniciando.",
} as const satisfies PartialTranslation<typeof source>;
