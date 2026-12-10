import { useState } from 'react'
import { EXERCISES } from '../../data/exercises'
import { removeAllGifs, useGifs } from '../../db/gifs'
import { Card } from '../../components/Page'
import GifPicker from '../gym/GifPicker'

/** The user's private exercise GIFs. */
export default function GifsCard() {
  const gifs = useGifs()
  const [confirm, setConfirm] = useState(false)
  const count = EXERCISES.filter((e) => gifs?.has(e.id)).length

  return (
    <div id="gifs" className="scroll-mt-[calc(env(safe-area-inset-top)+1rem)]">
      <Card>
        <h2 className="font-semibold">Exercise GIFs</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Pick GIF files to use as the front picture of your exercises. They’re saved only on this phone and aren’t in your backups.
        </p>
        <p className="my-3 text-sm">
          <span className="font-semibold">{count}</span> of {EXERCISES.length} exercises have one.
        </p>
        <GifPicker label="Add GIFs" />
        <p className="mt-2 text-xs text-neutral-500">
          You can pick several at once. Files are matched by name, like 0025-….gif or bench-press.gif. For any other name, open the
          exercise and add it there.
        </p>
        {!!gifs?.size && (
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
