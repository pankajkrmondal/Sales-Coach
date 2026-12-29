import { PageHeader } from '../../components/ui.jsx';

/** One Admin Panel section: page header from the section's entry in adminNav, then its panel. */
export default function AdminSectionPage({ item }) {
  return (
    <>
      <PageHeader eyebrow={item.group} title={item.label} subtitle={item.description} />
      <div className="mw-section">{item.render()}</div>
    </>
  );
}
