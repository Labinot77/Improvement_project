"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

// "YYYY-MM-DD" <-> local Date (noon avoids DST edge cases)
const toDate = (s: string) => (s ? new Date(`${s}T12:00:00`) : undefined)
const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

type Props = {
  value: string // "YYYY-MM-DD"
  onChange: (value: string) => void
  max?: string
  min?: string
  disabled?: boolean
  id?: string
  className?: string
  "aria-label"?: string
}

/** Date field: a button that opens a calendar popover. Values are "YYYY-MM-DD". */
function DatePicker({ value, onChange, max, min, disabled, id, className, ...rest }: Props) {
  const [open, setOpen] = React.useState(false)
  const selected = toDate(value)
  const maxDate = max ? toDate(max) : undefined
  const minDate = min ? toDate(min) : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          id={id}
          type="button"
          aria-label={rest["aria-label"]}
          className={cn(
            "flex h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm transition-colors hover:border-foreground/30 focus-visible:border-primary/70 focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=open]:border-primary/70",
            !selected && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {selected ? selected.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "Pick a date"}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          weekStartsOn={1}
          disabled={[...(maxDate ? [{ after: maxDate }] : []), ...(minDate ? [{ before: minDate }] : [])]}
          onSelect={(d) => {
            if (!d) return
            onChange(toISO(d))
            setOpen(false)
          }}
          className="bg-transparent"
        />
      </PopoverContent>
    </Popover>
  )
}

export { DatePicker }
