import { useMutation, useQuery } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import { handleUpload } from '@/helpers/handleUpload'
import type { RouterInput, RouterOutput } from '@codeanker/api'
import { useAusschreibung } from './useAusschreibung'

export type Dokument = RouterOutput['unterveranstaltung']['documents'][number]
type Aenderung = NonNullable<RouterInput['unterveranstaltung']['gliederungPatch']['data']>

/** Dokumente der geöffneten Ausschreibung, Teilnehmende finden sie bei ihrem Ticket */
export function useDokumente() {
  const { id, refresh } = useAusschreibung()

  const { data: dokumente } = useQuery({
    queryKey: ['ausschreibung', id, 'dokumente'],
    queryFn: () => apiClient.unterveranstaltung.documents.query({ id: id.value }),
  })

  const speichern = async (data: Aenderung) => {
    await apiClient.unterveranstaltung.gliederungPatch.mutate({ id: id.value, data })
    await refresh()
  }

  const hochladen = useMutation({
    mutationFn: async (file: File) => {
      const { id: fileId } = await handleUpload(file)
      await speichern({ addDocuments: [{ name: file.name.replace(/\.[^.]+$/, ''), fileId }] })
    },
    onSuccess: () => toast.success('Dokument hochgeladen'),
    onError: () => toast.error('Das Dokument konnte nicht hochgeladen werden.'),
  })

  const umbenennen = useMutation({
    mutationFn: (dokument: { id: string; name: string }) => speichern({ updateDocuments: [dokument] }),
    onSuccess: () => toast.success('Dokument umbenannt'),
    onError: () => toast.error('Die Änderung konnte nicht gespeichert werden.'),
  })

  const loeschen = useMutation({
    mutationFn: (dokumentId: string) => speichern({ deleteDocumentIds: [dokumentId] }),
    onSuccess: () => toast.success('Dokument gelöscht'),
    onError: () => toast.error('Die Änderung konnte nicht gespeichert werden.'),
  })

  return { dokumente, hochladen, umbenennen, loeschen }
}
