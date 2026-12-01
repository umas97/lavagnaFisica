// Double click on a .lavagna file opens it in the installed app (Chrome desktop, SPEC §12.3): the
// manifest declares the file handler, the launch queue hands over the files. Each file opens as a
// new board (SPEC §2.3).
import { apriTestoFile } from '../ui/azioniFile';

interface ParametriLancio {
  readonly files: readonly { getFile(): Promise<File> }[];
}
interface CodaLancio {
  setConsumer(consumatore: (p: ParametriLancio) => void): void;
}

export function registraFileHandler(): void {
  const coda = (window as unknown as { launchQueue?: CodaLancio }).launchQueue;
  coda?.setConsumer((parametri) => {
    void (async () => {
      for (const maniglia of parametri.files) {
        const file = await maniglia.getFile();
        await apriTestoFile(await file.text(), file.name);
      }
    })();
  });
}
