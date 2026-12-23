"use client";

import parsePhoneNumber, {AsYouType, getCountries, getCountryCallingCode, type CountryCode} from "libphonenumber-js/max";
import {Check, ChevronDown, Search, X} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useEffect, useId, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent} from "react";
import flags from "react-phone-number-input/flags";
import englishLabels from "react-phone-number-input/locale/en";
import PhoneInput from "react-phone-number-input/max";

import {bookingDefaultCountry} from "@/lib/validation/booking-phone";

type CountryOption = {value: CountryCode; label: string};

function CountryFlag({country}: {country: CountryCode}) {
  const Flag = flags[country];
  return (
    <span aria-hidden="true" className="block h-4 w-6 shrink-0 overflow-hidden rounded-sm ring-1 ring-[#493426]/15 [&>svg]:h-full [&>svg]:w-full">
      {Flag ? <Flag title="" /> : country}
    </span>
  );
}

function searchKey(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function CountryPicker({value, options, onChange, internationalEntry, onManualSelection, disabled, readOnly}: {
  value?: CountryCode;
  options: {value?: CountryCode; label?: string}[];
  onChange: (country: CountryCode) => void;
  internationalEntry?: boolean;
  onManualSelection?: () => void;
  disabled?: boolean;
  readOnly?: boolean;
}) {
  const t = useTranslations("BookingDemo");
  const selected = value ?? bookingDefaultCountry;
  const countries: CountryOption[] = options.flatMap((option) => option.value && option.label
    ? [{value: option.value, label: option.label}] : []);
  const selectedLabel = countries.find((option) => option.value === selected)?.label ?? selected;
  const dialCode = `+${getCountryCallingCode(selected)}`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const titleId = useId();
  const dialogId = useId();
  const listId = useId();
  const keyword = searchKey(query);
  const codeQuery = keyword.replace(/^00/, "+").replace(/[\s()-]/g, "");
  const matches = countries.filter(({value, label}) => (
    searchKey(label).includes(keyword) || searchKey(value).includes(keyword) ||
    (codeQuery && `+${getCountryCallingCode(value)}`.includes(codeQuery))
  ));

  function close() {
    dialog.current?.close();
    setOpen(false);
  }

  function select(country: CountryCode) {
    close();
    if (country === selected) return;
    onManualSelection?.();
    onChange(country);
  }

  function focusOption(index: number) {
    list.current?.querySelectorAll<HTMLButtonElement>("button")[index]?.focus();
  }

  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(event.key === "ArrowDown" ? 0 : matches.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (matches[0]) select(matches[0].value);
    }
  }

  return (
    <div className="shrink-0">
      <button
        aria-controls={dialogId}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${t("phoneCountry")}: ${selectedLabel} (${dialCode})`}
        className="field-input flex !w-auto items-center justify-center gap-1.5 !px-2.5 text-sm font-medium"
        disabled={disabled || readOnly}
        onClick={() => {
          setQuery("");
          setOpen(true);
          dialog.current?.showModal();
          search.current?.focus();
        }}
        type="button"
      >
        <CountryFlag country={selected} />
        {!internationalEntry && <span className="tabular-nums">{dialCode}</span>}
        <ChevronDown aria-hidden="true" size={14} />
      </button>
      <dialog
        aria-labelledby={titleId}
        id={dialogId}
        className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-[#c9a96e]/45 bg-[#fffaf3] p-0 text-[#493426] shadow-xl backdrop:bg-[#38271e]/65"
        onCancel={(event) => {event.preventDefault(); close();}}
        onClose={() => setOpen(false)}
        ref={dialog}
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
          <h2 className="font-serif text-xl" id={titleId}>{t("phoneCountry")}</h2>
          <button aria-label={t("phoneCountryClose")} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#493426]/15 hover:bg-[#f3e5d2]" onClick={close} type="button"><X aria-hidden="true" size={20} /></button>
        </div>
        <div className="relative m-4 sm:mx-5">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#68584d]" size={17} />
          <input
            aria-controls={listId}
            aria-label={t("phoneCountrySearch")}
            autoComplete="off"
            className="field-input !pl-10"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleSearchKey}
            placeholder={t("phoneCountrySearch")}
            ref={search}
            type="search"
            value={query}
          />
        </div>
        <ul className="max-h-[min(50dvh,22rem)] overflow-y-auto overscroll-contain px-3 pb-4" id={listId} ref={list}>
          {open && matches.map((option, index) => (
            <li key={option.value}>
              <button
                aria-current={option.value === selected ? "true" : undefined}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-[#f3e5d2] focus-visible:outline-2 focus-visible:outline-[#493426] ${option.value === selected ? "bg-[#f3e5d2] font-semibold" : ""}`}
                onClick={() => select(option.value)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    if (event.key === "ArrowUp" && index === 0) search.current?.focus();
                    else focusOption((index + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
                  } else if (event.key === "Home" || event.key === "End") {
                    event.preventDefault();
                    focusOption(event.key === "Home" ? 0 : matches.length - 1);
                  }
                }}
                type="button"
              >
                <CountryFlag country={option.value} />
                <span className="min-w-0 flex-1 break-words">{option.label}</span>
                <span className="shrink-0 tabular-nums text-[#68584d]">+{getCountryCallingCode(option.value)}</span>
                {option.value === selected && <Check aria-hidden="true" className="shrink-0" size={15} />}
              </button>
            </li>
          ))}
          {open && !matches.length && <li className="px-3 py-4 text-sm text-[#68584d]" role="status">{t("phoneCountryEmpty")}</li>}
        </ul>
      </dialog>
    </div>
  );
}

export function BookingPhoneInput({id, country, value, error, onCountryChange, onChange}: {
  id: string;
  country: CountryCode;
  value: string;
  error?: string;
  onCountryChange: (country: CountryCode) => void;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("BookingDemo");
  const locale = useLocale();
  const [revision, setRevision] = useState(0);
  const [internationalEntry, setInternationalEntry] = useState(false);
  const focusAfterPaste = useRef(false);
  const container = useRef<HTMLDivElement>(null);
  const names = new Intl.DisplayNames([locale], {type: "region", fallback: "none"});
  const labels = {
    ...Object.fromEntries(getCountries().map((code) => [code, names.of(code) ?? englishLabels[code] ?? code])),
    country: t("phoneCountry"),
  };

  useEffect(() => {
    if (focusAfterPaste.current) {
      container.current?.querySelector<HTMLInputElement>("input[type='tel']")?.focus();
      focusAfterPaste.current = false;
    }
  }, [revision]);

  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").trim();
    const number = parsePhoneNumber(text, {defaultCountry: country, extract: false});
    if (!number?.isValid() || number.ext) return;
    const detected = number.country ?? (number.getPossibleCountries().includes(country) ? country : undefined);
    if (!detected) return;
    // Apply the complete number as E.164 once, then present its national part
    // alongside the detected country's separate calling code.
    event.preventDefault();
    onCountryChange(detected);
    onChange(number.number);
    setInternationalEntry(false);
    focusAfterPaste.current = true;
    setRevision((current) => current + 1);
  }

  return (
    <div className="min-w-0" ref={container}>
      <label className="field-label" htmlFor={id}>{t("phone")}</label>
      <PhoneInput
        addInternationalOption={false}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={Boolean(error)}
        autoComplete="off"
        className="flex min-w-0 items-start gap-2"
        countrySelectComponent={CountryPicker}
        countrySelectProps={{internationalEntry, onManualSelection: () => setInternationalEntry(false)}}
        defaultCountry={country}
        id={id}
        initialValueFormat="national"
        inputMode="tel"
        key={revision}
        labels={labels}
        locales={locale}
        name="phone"
        numberInputProps={{className: "field-input min-w-0 flex-1 !px-3"}}
        onChange={(next) => onChange(next ?? "")}
        onCountryChange={(next) => {if (next) onCountryChange(next);}}
        onInput={(event: FormEvent<HTMLInputElement>) => {
          const formatter = new AsYouType(country);
          formatter.input(event.currentTarget.value);
          setInternationalEntry(formatter.isInternational());
        }}
        onPaste={paste}
        required
        spellCheck={false}
        value={value || undefined}
      />
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}
