export default function RiderDetailPreview({ detail }) {
  if (!detail?.rows?.length) return detail?.emptyMessage ? <p>{detail.emptyMessage}</p> : null;
  return (
    <section className="rider-career-overview" style={{overflowX: "auto"}}>
      <table className="career-overview-table">
        <caption>{detail.caption}</caption>
        <thead><tr>{detail.columns.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>
          {detail.rows.map(({cells, href}, index) => (
            <tr key={index}>
              {cells.map((value, i) => (
                <td key={i}>{href && i === 1 ? <a href={href}>{value}</a> : value ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
