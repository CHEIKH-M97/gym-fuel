import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { db } from '../../db/schema'
import type { Entry, MealType } from '../../db/types'
import { entryTotals } from '../../lib/macros'
import Sheet from '../../components/Sheet'
import QtyPicker from '../../components/QtyPicker'
import MealPicker from '../../components/MealPicker'
import MacroLine from '../../components/MacroLine'

interface Props {
  entry: Entry | null
  onClose: () => void
}

export default function EntryEditSheet({ entry, onClose }: Props) {
  return (
    <Sheet open={entry !== null} onClose={onClose} title={entry?.name ?? ''}>
      {/* key: reset the form state whenever a different entry is opened */}
      {entry && <EditForm key={entry.id} entry={entry} onDone={onClose} />}
    </Sheet>
  )
}

function EditForm({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const [qty, setQty] = useState(entry.qty)
  const [meal, setMeal] = useState<MealType>(entry.meal)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const totals = entryTotals({ ...entry, qty })

  const save = async () => {
    await db.entries.update(entry.id!, { qty, meal })
    onDone()
  }

  const remove = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    await db.entries.delete(entry.id!)
    onDone()
  }

  return (
    <div className="space-y-5">
      <QtyPicker value={qty} onChange={setQty} unitLabel={entry.servingLabel} />
      <MacroLine totals={totals} />
      <MealPicker value={meal} onChange={setMeal} />
      <div className="flex gap-3">
        <button
          onClick={remove}
          className={`flex h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold ${
            confirmDelete ? 'flex-1 bg-rose-500 text-white' : 'bg-neutral-800 text-rose-400'
          }`}
        >
          <Trash2 size={18} aria-hidden />
          {confirmDelete ? 'Tap again to delete' : <span className="sr-only">Delete</span>}
        </button>
        {!confirmDelete && (
          <button onClick={save} className="h-12 flex-1 rounded-xl bg-lime-400 font-semibold text-neutral-950">
            Save
          </button>
        )}
      </div>
    </div>
  )
}
