import { useState } from 'react';

/**
 * The values and errors of a small form. rules: { name: (value, values) => 'what is wrong' or nothing }.
 *   field('email')  for <Field>:        htmlFor and error
 *   input('email')  for the control:    id, name, value, onChange
 *   check()         true when all is fine; if not, shows the errors and goes to the first one
 */
export default function useFields(initial, rules, prefix = 'f') {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const id = (name) => `${prefix}-${name}`;

  function set(name, value) {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }

  function check() {
    const found = {};
    for (const [name, rule] of Object.entries(rules)) {
      const wrong = rule(values[name], values);
      if (wrong) found[name] = wrong;
    }
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) document.getElementById(id(first))?.focus();
    return !first;
  }

  return {
    values,
    check,
    field: (name) => ({ htmlFor: id(name), error: errors[name] }),
    input: (name) => ({ id: id(name), name, value: values[name], onChange: (e) => set(name, e.target.value) }),
  };
}

export const isEmail = (v) => /^\S+@\S+\.\S+$/.test(v.trim());
