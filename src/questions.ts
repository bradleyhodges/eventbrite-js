import { CollectionService, filters, type ListEndpoint } from "./baseApi";
import type { Controls } from "./expansions";
import type { PageOptions } from "./pagination";
import { path } from "./request";
import { type EventbriteResult, toResult } from "./result";
import type { Deleted, Html, Resource, Text } from "./types";

export interface QuestionInput {
    question: Html;
    required?: boolean;
    type: "checkbox" | "dropdown" | "text" | "paragraph" | "radio" | "waiver";
    respondent?: "ticket_buyer" | "attendee";
    waiver?: string;
    choices?: { answer: Html; quantity_available?: number }[];
    ticket_classes?: { id: string }[];
    parent_id?: string;
    parent_choice_id?: string;
    display_answer_on_order?: boolean;
}

export type DefaultQuestionInput = Partial<QuestionInput> & {
    canned_type: string;
    required: boolean;
};

export interface Question extends Resource {
    question: Text;
    required: boolean;
    type: string;
    respondent?: string;
    status?: string;
    collect_before_payment?: boolean | null;
    enable_sms_marketing_consent?: boolean | null;
    waiver?: string;
    choices?: {
        id: string;
        answer: Text;
        quantity_available?: number;
        quantity_sold?: number;
        low_stock?: number;
        subquestion_ids?: string[];
    }[];
    ticket_classes?: { id: string; name: string }[];
    parent_id?: string;
    parent_choice_id?: string;
    display_answer_on_order?: boolean;
    sorting?: number | null;
    include?: boolean;
    editable?: boolean;
    group_id?: string;
    group_display_header?: string;
    default_value?: string | null;
}

/** A built-in field can have a null label and type on reads and writes. */
export interface DefaultQuestion extends Omit<Question, "question" | "type"> {
    question: Text | null;
    type: string | null;
}

type QuestionOptions = Controls & { event: string; question: string };
export type ListQuestionsOptions = PageOptions & {
    event: string;
    as_owner?: boolean;
};
export type ListDefaultQuestionsOptions = PageOptions & {
    event: string;
    include_all?: boolean;
};

export class QuestionsApi extends CollectionService<
    Question,
    ListQuestionsOptions
> {
    /** Request the organiser's view of custom questions with `as_owner`. */
    protected endpoint(options: ListQuestionsOptions): ListEndpoint {
        return {
            path: path`/events/${options.event}/questions/`,
            key: "questions",
            params: filters(options, ["event"], ["as_owner"]),
        };
    }

    /** Resolve a custom question and any answer choices or ticket restrictions. */
    get(options: QuestionOptions): Promise<EventbriteResult<Question>> {
        return toResult(() =>
            this.api.get<Question>(
                path`/events/${options.event}/questions/${options.question}/`,
                options,
            ),
        );
    }

    /**
     * Add a custom question to a registration form.
     *
     * @param options - Event ID, prompt, input type and optional answer rules.
     *
     * @returns The saved question with its assigned ID, or a service error.
     *
     * @example
     * await client.questions.create({
     *     event,
     *     input: {
     *         question: { html: "What is your preferred name?" },
     *         type: "text",
     *         respondent: "attendee",
     *     },
     * });
     */
    create(
        options: Controls & { event: string; input: QuestionInput },
    ): Promise<EventbriteResult<Question>> {
        return toResult(() =>
            this.api.post<Question>(
                path`/events/${options.event}/questions/`,
                { question: options.input },
                options,
            ),
        );
    }

    /** Remove a custom question from this event's registration form. */
    delete(options: QuestionOptions): Promise<EventbriteResult<Deleted>> {
        return toResult(() =>
            this.api.remove(
                path`/events/${options.event}/questions/${options.question}/`,
                options,
            ),
        );
    }
}

/** Keep the previously observed plural route for individual built-in questions. */
export class DefaultQuestionsApi extends CollectionService<
    Question,
    ListDefaultQuestionsOptions
> {
    /** Set `include_all` to include built-in fields absent from the current form. */
    protected endpoint(options: ListDefaultQuestionsOptions): ListEndpoint {
        return {
            path: path`/events/${options.event}/canned_questions/`,
            key: "questions",
            params: filters(options, ["event"], ["include_all"]),
        };
    }

    /** Look up a built-in field by ID. Use the list to read its label and input type. */
    get(options: QuestionOptions): Promise<EventbriteResult<DefaultQuestion>> {
        return toResult(() =>
            this.api.get<DefaultQuestion>(
                path`/events/${options.event}/canned_questions/${options.question}/`,
                options,
            ),
        );
    }

    /** Enable a built-in field by `canned_type`. Include the required flag. */
    create(
        options: Controls & { event: string; input: DefaultQuestionInput },
    ): Promise<EventbriteResult<DefaultQuestion>> {
        return toResult(() =>
            this.api.post<DefaultQuestion>(
                path`/events/${options.event}/canned_questions/`,
                { question: options.input },
                options,
            ),
        );
    }

    /** Change registration rules and return the updated field. */
    update(
        options: QuestionOptions & { input: Partial<DefaultQuestionInput> },
    ): Promise<EventbriteResult<DefaultQuestion>> {
        return toResult(() =>
            this.api.post<DefaultQuestion>(
                path`/events/${options.event}/canned_questions/${options.question}/`,
                { question: options.input },
                options,
            ),
        );
    }

    /** Remove a built-in field from this event's registration form. */
    delete(options: QuestionOptions): Promise<EventbriteResult<Deleted>> {
        return toResult(() =>
            this.api.remove(
                path`/events/${options.event}/canned_questions/${options.question}/`,
                options,
            ),
        );
    }
}
