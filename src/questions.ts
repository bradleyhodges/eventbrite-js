import { ResourceApi } from "./baseApi";
import { path } from "./request";
import type {
    Deleted,
    Html,
    ListOptions,
    Page,
    RequestOptions,
    Resource,
    Text,
} from "./types";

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
};

export interface Question extends Resource {
    question: Text;
    required: boolean;
    type: string;
    respondent?: string;
    waiver?: string;
    choices?: {
        id: string;
        answer: Text;
        quantityAvailable?: number;
        quantitySold?: number;
        lowStock?: boolean;
        subquestionIds?: string[];
    }[];
    ticketClasses?: { id: string; name: string }[];
    parentId?: string;
    parentChoiceId?: string;
    displayAnswerOnOrder?: boolean;
    sorting?: number;
    include?: boolean;
    editable?: boolean;
    groupId?: string;
    groupDisplayHeader?: string;
    defaultValue?: string | null;
}

export class QuestionsApi extends ResourceApi {
    /**
     * Inspect custom questions on a registration form.
     *
     * @param eventId - The event whose registration form to use.
     * @param options - Request the organiser's view with `query.as_owner` when
     *     authorised.
     *
     * @returns One page of questions and any available answer choices.
     */
    listByEvent(
        eventId: string,
        options?: ListOptions<{ as_owner?: boolean }>,
    ): Promise<Page<"questions", Question>> {
        return this.api.list(
            path`/events/${eventId}/questions/`,
            "questions",
            options,
        );
    }

    /**
     * Look up the wording and answer type for a custom question.
     *
     * @param eventId - The event whose registration form to use.
     * @param id - The custom question ID on this form.
     * @param options - Expansions and request controls.
     *
     * @returns The question with any choices or ticket class restrictions.
     */
    get(
        eventId: string,
        id: string,
        options?: RequestOptions,
    ): Promise<Question> {
        return this.api.get(path`/events/${eventId}/questions/${id}/`, options);
    }

    /**
     * Add a custom question to a registration form.
     *
     * @param eventId - The event whose registration form to use.
     * @param question - The prompt, input type and optional respondent and answer
     *     rules.
     * @param options - Expansions and request controls.
     *
     * @returns The saved question with its assigned ID.
     *
     * @example
     * await client.questions.create(eventId, {
     *     question: { html: "What is your preferred name?" },
     *     type: "text",
     *     respondent: "attendee",
     * });
     */
    create(
        eventId: string,
        question: QuestionInput,
        options?: RequestOptions,
    ): Promise<Question> {
        return this.api.post(
            path`/events/${eventId}/questions/`,
            { question },
            options,
        );
    }

    /**
     * Remove a custom question from the registration form.
     *
     * @param eventId - The event whose registration form to use.
     * @param id - The custom question ID on this form.
     * @param options - Expansions and request controls.
     *
     * @returns The deletion result reported by Eventbrite.
     */
    delete(
        eventId: string,
        id: string,
        options?: RequestOptions,
    ): Promise<Deleted> {
        return this.api.remove(
            path`/events/${eventId}/questions/${id}/`,
            options,
        );
    }
}

/** The live API routes individual canned questions under the plural events collection. */
export class DefaultQuestionsApi extends ResourceApi {
    /**
     * Inspect Eventbrite's built-in questions for a registration form.
     *
     * @param eventId - The event whose registration form to use.
     * @param options - Set `query.include_all` to include questions absent from
     *     the form.
     *
     * @returns One page of built-in questions and their inclusion settings.
     */
    listByEvent(
        eventId: string,
        options?: ListOptions<{ include_all?: boolean }>,
    ): Promise<Page<"questions", Question>> {
        return this.api.list(
            path`/events/${eventId}/canned_questions/`,
            "questions",
            options,
        );
    }

    /**
     * Check how a built-in field is configured for this event.
     *
     * @param eventId - The event whose registration form to use.
     * @param id - The built-in question identifier, such as `email`.
     * @param options - Expansions and request controls.
     *
     * @returns The field definition under `question`.
     */
    get(
        eventId: string,
        id: string,
        options?: RequestOptions,
    ): Promise<{ question: Question }> {
        return this.api.get(
            path`/events/${eventId}/canned_questions/${id}/`,
            options,
        );
    }

    /**
     * Add a built-in field to the registration form.
     *
     * @param eventId - The event whose registration form to use.
     * @param question - The `canned_type` and any overrides for this form.
     * @param options - Expansions and request controls.
     *
     * @returns The saved question directly, without a `question` wrapper.
     */
    create(
        eventId: string,
        question: DefaultQuestionInput,
        options?: RequestOptions,
    ): Promise<Question> {
        return this.api.post(
            path`/events/${eventId}/canned_questions/`,
            { question },
            options,
        );
    }

    /**
     * Change the rules for a built-in registration field.
     *
     * @param eventId - The event whose registration form to use.
     * @param id - The built-in question identifier, such as `email`.
     * @param question - Fields to change, such as whether an answer is required.
     * @param options - Expansions and request controls.
     *
     * @returns The updated field definition under `question`.
     */
    update(
        eventId: string,
        id: string,
        question: Partial<DefaultQuestionInput>,
        options?: RequestOptions,
    ): Promise<{ question: Question }> {
        return this.api.post(
            path`/events/${eventId}/canned_questions/${id}/`,
            { question },
            options,
        );
    }

    /**
     * Remove a built-in field from this event's registration form.
     *
     * @param eventId - The event whose registration form to use.
     * @param id - The built-in question identifier, such as `email`.
     * @param options - Expansions and request controls.
     *
     * @returns The deletion result reported by Eventbrite.
     */
    delete(
        eventId: string,
        id: string,
        options?: RequestOptions,
    ): Promise<Deleted> {
        return this.api.remove(
            path`/events/${eventId}/canned_questions/${id}/`,
            options,
        );
    }
}
