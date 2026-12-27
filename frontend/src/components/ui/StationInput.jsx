import React, { useId, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import apiClient from '../../services/api';

// Names that start with the text come before names that only contain it
function findMatches(names, text) {
  const wanted = text.trim().toLowerCase();
  const matches = names.filter((name) => name.toLowerCase().includes(wanted));
  const startsWithText = (name) => name.toLowerCase().startsWith(wanted);
  return [...matches.filter(startsWithText), ...matches.filter((name) => !startsWithText(name))];
}

// Every place that asks for a station uses this field. It lists the saved stations when it is selected
// and narrows the list while typing. With mustChoose, only a saved station (or nothing) is accepted.
export const StationInput = ({
  label = 'Station',
  value,
  onChange,
  mustChoose = false,
  noMatchText = 'No saved station has this name',
  className = '',
  inputRef,
  ...inputProps
}) => {
  const id = useId();
  const ownRef = useRef(null);
  const fieldRef = inputRef || ownRef;
  const [names, setNames] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [draft, setDraft] = useState(null); // Text that is not a chosen station yet

  const text = draft ?? value;
  const options = names ? findMatches(names, isTyping ? text : '') : [];
  const isListVisible = isOpen && names !== null && (options.length > 0 || text.trim() !== '');

  const openList = () => {
    setIsOpen(true);
    setIsTyping(false);
    setActiveIndex(-1);
    // Read again each time, so a station that was just saved is in the list. The field also works without it.
    apiClient.get('/stations').then((response) => setNames(response.data.data)).catch(() => {});
  };

  const closeList = () => {
    setIsOpen(false);
    setIsTyping(false);
    setActiveIndex(-1);
    setDraft(null);
  };

  const choose = (name) => {
    onChange(name);
    closeList();
  };

  const handleType = (newText) => {
    setIsOpen(true);
    setIsTyping(true);
    setActiveIndex(-1);
    if (mustChoose && newText !== '') {
      setDraft(newText);
    } else {
      setDraft(null);
      onChange(newText);
    }
  };

  const handleBlur = () => {
    const typedStation = draft && names?.find((name) => name.toLowerCase() === draft.trim().toLowerCase());
    if (typedStation) onChange(typedStation);
    closeList();
  };

  const moveTo = (index) => {
    setActiveIndex(index);
    document.getElementById(`${id}-${index}`)?.scrollIntoView({ block: 'nearest' });
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        openList();
      } else if (options.length > 0) {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        moveTo(activeIndex === -1 && step === -1 ? options.length - 1 : (activeIndex + step + options.length) % options.length);
      }
    } else if (event.key === 'Enter' && isOpen) {
      const chosen = options[activeIndex] ?? (mustChoose && draft ? options[0] : undefined);
      if (chosen !== undefined) {
        event.preventDefault();
        choose(chosen);
      } else if (!mustChoose) {
        closeList();
      }
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      closeList();
    }
  };

  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          placeholder="Select or type a station name"
          {...inputProps}
          id={id}
          ref={fieldRef}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={isListVisible}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? `${id}-${activeIndex}` : undefined}
          value={text}
          onFocus={(event) => {
            event.target.select();
            openList();
          }}
          onClick={() => !isOpen && openList()}
          onBlur={handleBlur}
          onChange={(event) => handleType(event.target.value)}
          onKeyDown={handleKeyDown}
          className="input px-9"
        />
        {text && (
          <button
            type="button"
            aria-label="Clear the station"
            // Keeps the focus in the field, so the full list stays open
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              handleType('');
              fieldRef.current?.focus();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        {isListVisible && (
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label="Saved stations"
            onMouseDown={(event) => event.preventDefault()}
            className="absolute z-30 left-0 right-0 mt-1 max-h-64 overflow-y-auto py-1 bg-white border border-slate-200 rounded-lg shadow-lg text-sm"
          >
            {options.map((name, index) => (
              <li
                key={name}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseMove={() => index !== activeIndex && setActiveIndex(index)}
                onClick={() => choose(name)}
                className={`px-3 py-2 cursor-pointer break-words text-slate-800 ${index === activeIndex ? 'bg-sky-50' : ''} ${
                  name === value ? 'font-semibold' : ''
                }`}
              >
                {name}
              </li>
            ))}
            {options.length === 0 && <li role="presentation" className="px-3 py-2 text-slate-500">{noMatchText}</li>}
          </ul>
        )}
      </div>
    </div>
  );
};
