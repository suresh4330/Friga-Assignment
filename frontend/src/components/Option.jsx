// One card in an <OptionGroup>: a radio button with room for more than a line of text.
export default function Option({ name, checked, onChange, showRadio = true, children }) {
  return (
    <label className="option">
      <input type="radio" className={showRadio ? 'radio' : 'visually-hidden'} name={name} checked={checked} onChange={onChange} />
      {children}
    </label>
  );
}
