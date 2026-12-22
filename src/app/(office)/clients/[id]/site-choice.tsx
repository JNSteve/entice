'use client'

import React from 'react'
import { Checkbox } from '@/components/ui/checkbox'

export interface SiteOption {
  id: string
  name: string
}

/** null mode = not chosen yet, so nothing is shared by accident. */
export interface SiteChoiceValue {
  mode: 'all' | 'some' | null
  siteIds: string[]
}

export const NO_SITE_CHOICE: SiteChoiceValue = { mode: null, siteIds: [] }

/** What to save: null = all sites, undefined = the choice isn't finished. */
export function chosenSiteIds(value: SiteChoiceValue): string[] | null | undefined {
  if (value.mode === 'all') return null
  if (value.mode === 'some' && value.siteIds.length > 0) return value.siteIds
  return undefined
}

/** "Which sites can they see?" — used when issuing a link and when editing one. */
export function SiteChoice({
  sites,
  value,
  onChange,
}: {
  sites: SiteOption[]
  value: SiteChoiceValue
  onChange: (value: SiteChoiceValue) => void
}) {
  const name = React.useId()
  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1.5 font-medium">Which sites can they see?</legend>
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="radio"
          name={name}
          className="mt-0.5 size-4 accent-primary"
          checked={value.mode === 'all'}
          onChange={() => onChange({ ...value, mode: 'all' })}
        />
        <span>
          All sites
          <span className="block text-xs text-muted-foreground">
            Includes any sites you add for this client later.
          </span>
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="radio"
          name={name}
          className="mt-0.5 size-4 accent-primary"
          checked={value.mode === 'some'}
          onChange={() => onChange({ ...value, mode: 'some' })}
        />
        <span>Only these sites</span>
      </label>
      {value.mode === 'some' && (
        <div className="ml-6 flex flex-col gap-2">
          <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
            {sites.map((site) => (
              <label key={site.id} className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={value.siteIds.includes(site.id)}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...value,
                      siteIds:
                        checked === true
                          ? [...value.siteIds, site.id]
                          : value.siteIds.filter((id) => id !== site.id),
                    })
                  }
                />
                {site.name}
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Quotes and works with no site set won&apos;t show on this link.
          </p>
        </div>
      )}
    </fieldset>
  )
}
