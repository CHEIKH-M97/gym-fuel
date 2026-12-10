import { useState } from 'react'
import { removeAllGifs, useSavedGifs } from '../../db/gifs'
import { Card } from '../../components/Page'
import GifPicker from '../gym/GifPicker'

/** The user's private exercise GIFs. */
export default function GifsCard() {
  const saved = useSavedGifs()
  const [confirm, setConfirm] = useState(false)

  return (
    <div id="gifs" className="scroll-mt-[calc(env(safe-area-inset-top)+1rem)]">
      <Card>
        <h2 className="font-semibold">Exercise GIFs</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Pick a ZIP or GIF files to use as the front picture of your exercises. They’re saved only on this phone and aren’t in your
          backups.
        </p>
        <p className="my-3 text-sm">
          <span className="font-semibold">{saved?.size ?? '…'}</span> saved.
        </p>
        <GifPicker label="Add GIFs" />
        <p className="mt-2 text-xs text-neutral-500">
          Files are matched by the number their name starts with, like 0025-….gif. For any other name, open the exercise and add it there.
        </p>
        {!!saved?.size && (
          <button
            onClick={async () => {
              if (!confirm) return setConfirm(true)
              await removeAllGifs()
              setConfirm(false)
            }}
            onBlur={() => setConfirm(false)}
            className="mt-2 h-11 text-sm font-semibold text-rose-400"
          >
            {confirm ? 'Tap again to remove them all' : 'Remove all GIFs'}
          </button>
        )}
      </Card>
    </div>
  )
}
