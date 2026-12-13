import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "O GestiaPH não conseguiu iniciar",
  "startup.failedBody":
    "{message}\n\nSeus dados locais não foram redefinidos nem sobrescritos. Consulte o guia de solução de problemas para ver os passos de recuperação.",
  "startup.archiveChangedTitle": "Arquivos do GestiaPH foram alterados",
  "startup.archiveChangedBody":
    "Outro programa alterou o arquivo app.asar do GestiaPH. O GestiaPH funciona agora, mas não vai abrir depois que você fechá-lo.\n\nPara reparar, instale o GestiaPH novamente. Seus dados locais são mantidos.",
  "startup.archiveChangedDownload": "Baixar GestiaPH",
  "startup.filesDamagedBody":
    "Alguns arquivos do GestiaPH estão danificados ou faltando.\n\nPara reparar, instale o GestiaPH novamente. Seus dados locais são mantidos.",
  "startup.newerDataUpdatingTitle": "Atualizando o GestiaPH",
  "startup.newerDataUpdatingBody":
    "Uma versão mais recente do GestiaPH salvou seus dados. O GestiaPH instala a versão mais recente e depois abre de novo.\n\nSeus dados locais não foram redefinidos nem substituídos.",
  "startup.newerDataTitle": "Instale o GestiaPH mais recente",
  "startup.newerDataBody":
    "Uma versão mais recente do GestiaPH salvou seus dados, e esta versão ({version}) não consegue abri-los. Instale a versão mais recente para abrir seus dados.\n\nSeus dados locais não foram redefinidos nem substituídos.",
  "startup.newerDataDownload": "Baixar GestiaPH",
  "startup.newerDataGuide": "Abrir guia",
  "startup.newerDataQuit": "Sair",
  "startup.newerDataLoopTitle": "A versão mais recente do GestiaPH não abriu",
  "startup.newerDataLoopBody":
    "Uma versão mais recente do GestiaPH salvou seus dados, e esta versão ({version}) não consegue abri-los. O GestiaPH {loopVersion} parou antes de abrir várias vezes seguidas, então ele não será instalado de novo.\n\nInstale uma versão mais recente que a {loopVersion} quando houver uma disponível. Para obter ajuda, abra o guia.\n\nSeus dados locais não foram redefinidos nem substituídos.",
  "startup.newerDataReleases": "Ver versões",
  "startup.recoveryWindowTitle": "Recuperação do GestiaPH",
  "startup.recoveryTitle": "O GestiaPH não abriu",
  "startup.recoveryBody": {
    one: "O GestiaPH {version} parou antes de abrir, {count} vez seguida. Seus dados locais não foram redefinidos nem substituídos.",
    other:
      "O GestiaPH {version} parou antes de abrir, {count} vezes seguidas. Seus dados locais não foram redefinidos nem substituídos.",
  },
  "startup.recoveryHint":
    "Tente novamente ou instale a última versão que abriu. Para obter ajuda, exporte o diagnóstico e envie o arquivo com seu relato.",
  "startup.recoveryHintLatest":
    "O GestiaPH não encontrou uma versão anterior que consiga abrir seus dados. Tente novamente ou instale a versão mais recente. Para obter ajuda, exporte o diagnóstico e envie o arquivo com seu relato.",
  "startup.recoveryRetry": "Tentar de novo",
  "startup.recoveryPreviousVersion": "Baixar versão anterior",
  "startup.recoveryLatestVersion": "Baixar versão mais recente",
  "startup.recoveryExportDiagnostics": "Exportar diagnóstico",
  "startup.recoveryOpenDataFolder": "Abrir pasta de dados",
  "startup.recoveryQuit": "Sair",
  "startup.recoveryDiagnosticsSaved": "O arquivo de diagnóstico foi salvo.",
  "startup.recoveryActionFailed": "O GestiaPH não conseguiu fazer esta ação.",
  "startup.databaseCheckTitle": "Verificando o banco de dados",
  "startup.databaseCheckBody":
    "O GestiaPH verifica seus dados antes de abrir. Com um banco de dados grande, isso pode levar alguns minutos.",
} as const satisfies PartialTranslation<typeof source>;
