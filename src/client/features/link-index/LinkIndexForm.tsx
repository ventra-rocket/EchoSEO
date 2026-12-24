import type { FormEvent, ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { Section } from "@/client/components/Page";
import type { MessageId } from "@/client/i18n/messages";
import { Button } from "@/client/ui/button";
import { Field, Input } from "@/client/ui/input";

/** The search card both free views open with: fields in a row, one action. */
export function LinkIndexForm({
  submitId,
  disabled,
  problem,
  onSubmit,
  children,
}: {
  submitId: MessageId;
  disabled: boolean;
  /** What is wrong with the last submit, if anything. */
  problem: ReactNode;
  onSubmit: () => void;
  children: ReactNode;
}) {
  return (
    <Section>
      <form
        className="flex flex-col gap-3 md:flex-row md:items-end"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {children}
        <Button type="submit" size="lg" disabled={disabled}>
          <FormattedMessage id={submitId} />
        </Button>
      </form>
      {problem ? (
        <p role="alert" className="mt-2.5 text-[13px] text-error">
          {problem}
        </p>
      ) : null}
    </Section>
  );
}

export function DomainField({
  id,
  label,
  icon,
  optional,
  placeholder,
  invalid,
  value,
  onChange,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  optional?: boolean;
  placeholder: string;
  invalid: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={label} optional={optional} className="md:flex-1">
      <Input
        id={id}
        size="lg"
        icon={icon}
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={placeholder}
        invalid={invalid}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
