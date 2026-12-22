/**
 * The new pipeline form: its fields, two worked examples, and the checks its values must pass.
 * The checks match the engine's own, so a request the form accepts is one the engine accepts.
 */

/** The form's fields, named as the engine names them in the request. */
export type PipelineFormField = "country" | "customer" | "product" | "instruction" | "sources";

/** What the admin typed. `sources` is the raw text: one link per line. */
export type PipelineFormValues = Record<PipelineFormField, string>;

/** A message for each field that doesn't pass its check. */
export type PipelineFormErrors = Partial<Record<PipelineFormField, string>>;

/** A ready-made request the admin can start from. */
export type PipelineExample = {
  id: string;
  countryCode: string;
  label: string;
  values: PipelineFormValues;
};

export const EMPTY_PIPELINE_FORM: PipelineFormValues = {
  country: "",
  customer: "",
  product: "",
  instruction: "",
  sources: "",
};

export const PIPELINE_EXAMPLES: PipelineExample[] = [
  {
    id: "saudi-investment-account",
    countryCode: "SA",
    label: "Investment account",
    values: {
      country: "Saudi Arabia",
      customer: "Individual",
      product: "Investment account",
      instruction:
        "Onboard Saudi resident investors. We need identity, address and source of funds checks.",
      sources: "",
    },
  },
  {
    id: "uae-remittance",
    countryCode: "AE",
    label: "Remittance",
    values: {
      country: "United Arab Emirates",
      customer: "Individual",
      product: "Remittance",
      instruction:
        "Let foreign workers in the UAE send money home through our app. Keep it minimal.",
      sources: "",
    },
  },
];

// Each message says what to do, so the admin can fix the field without guessing.
const FIELD_MESSAGES: Record<PipelineFormField, string> = {
  country: "Enter the country you onboard customers in.",
  customer: "Enter who you onboard, such as individuals or companies.",
  product: "Enter the product, such as an investment account.",
  instruction: "Describe what you need checked.",
  sources: "Each source must be a full link that starts with https://, one per line.",
};

const REQUIRED_FIELDS = ["country", "customer", "product", "instruction"] as const;

// A line break of any kind: sources are typed one per line.
const LINE_BREAK = /\r?\n/;

/** Check every field the way the engine will, and return a message for each one that fails. */
export function validatePipelineForm(values: PipelineFormValues): PipelineFormErrors {
  const errors: PipelineFormErrors = {};

  for (const field of REQUIRED_FIELDS) {
    const isBlank = values[field].trim() === "";

    if (isBlank) {
      errors[field] = FIELD_MESSAGES[field];
    }
  }

  const sources = splitSources(values.sources);
  const hasInvalidSource = !sources.every(isHttpsLink);

  if (hasInvalidSource) {
    errors.sources = FIELD_MESSAGES.sources;
  }

  return errors;
}

/** The messages for fields the engine turned down, for fields this form knows. */
export function messagesForFields(fields: string[]): PipelineFormErrors {
  const errors: PipelineFormErrors = {};

  for (const field of fields) {
    if (isPipelineFormField(field)) {
      errors[field] = FIELD_MESSAGES[field];
    }
  }

  return errors;
}

/** The request as the engine takes it: every field trimmed, the sources split into links. */
export function toPipelineRequest(values: PipelineFormValues) {
  return {
    country: values.country.trim(),
    customer: values.customer.trim(),
    product: values.product.trim(),
    instruction: values.instruction.trim(),
    sources: splitSources(values.sources),
  };
}

/** A saved request back in the form, to edit it. Sources aren't saved, so their box is empty. */
export function toPipelineFormValues(
  request: Omit<PipelineFormValues, "sources">,
): PipelineFormValues {
  return {
    country: request.country,
    customer: request.customer,
    product: request.product,
    instruction: request.instruction,
    sources: "",
  };
}

/** The links in the sources box: one per line, blank lines and spaces dropped. */
export function splitSources(text: string): string[] {
  const lines = text.split(LINE_BREAK);
  const links = lines.map((line) => line.trim());

  return links.filter((link) => link !== "");
}

function isHttpsLink(text: string): boolean {
  const url = URL.parse(text);
  const hasHost = url !== null && url.hostname !== "";

  return hasHost && url.protocol === "https:";
}

function isPipelineFormField(field: string): field is PipelineFormField {
  return field in FIELD_MESSAGES;
}
