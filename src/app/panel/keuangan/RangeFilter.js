import { ENTITY_LABEL } from "@/lib/config";

export function RangeFilter({ action, range, extra = {} }) {
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      {Object.entries(extra).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div>
        <label htmlFor="dari" className="hint mt-0 mb-1 block">
          Dari
        </label>
        <input
          id="dari"
          name="dari"
          type="date"
          defaultValue={range.from}
          className="input py-1.5"
        />
      </div>
      <div>
        <label htmlFor="sampai" className="hint mt-0 mb-1 block">
          Sampai
        </label>
        <input
          id="sampai"
          name="sampai"
          type="date"
          defaultValue={range.to}
          className="input py-1.5"
        />
      </div>
      <div>
        <label htmlFor="entitas" className="hint mt-0 mb-1 block">
          Entitas
        </label>
        <select
          id="entitas"
          name="entitas"
          defaultValue={range.entity || ""}
          className="input py-1.5"
        >
          <option value="">All entities</option>
          {Object.entries(ENTITY_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <button className="btn-ghost btn-sm">Apply</button>
    </form>
  );
}
