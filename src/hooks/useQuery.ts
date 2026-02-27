import {
    useQuery as useQueryBase,
    useSuspenseQuery as useSuspenseQueryBase,
    type MaybeQueryResult,
    type QueryResult,
    type UseQueryOptions
} from "@rocicorp/zero/react";
import type {
    Falsy,
    PullRow,
    QueryOrQueryRequest,
    ReadonlyJSONValue,
    Schema
} from "@rocicorp/zero";
import type { Schema as AppSchema, AppContext } from "@/zero/schema";

/**
 * Typed wrapper around Zero's `useQuery()` hook.
 *
 * Subscribes to a ZQL query and re-renders when the results change.
 * Returns `[data, resultDetails]`. The `resultDetails.type` field indicates
 * whether the result is `"complete"` (server-confirmed) or `"unknown"`.
 *
 * Usage:
 * ```ts
 * const [channels] = useQuery(queries.channels());
 * const [messages] = useQuery(queries.channelMessages({ channelId }));
 * ```
 */
export function useQuery<
    TTable extends keyof AppSchema["tables"] & string,
    TInput extends ReadonlyJSONValue | undefined,
    TOutput extends ReadonlyJSONValue | undefined,
    TReturn = PullRow<TTable, AppSchema>
>(
    query: QueryOrQueryRequest<TTable, TInput, TOutput, AppSchema, TReturn, AppContext>,
    options?: UseQueryOptions | boolean
): QueryResult<TReturn>;

export function useQuery<
    TTable extends keyof AppSchema["tables"] & string,
    TInput extends ReadonlyJSONValue | undefined,
    TOutput extends ReadonlyJSONValue | undefined,
    TReturn = PullRow<TTable, AppSchema>
>(
    query: QueryOrQueryRequest<TTable, TInput, TOutput, AppSchema, TReturn, AppContext> | Falsy,
    options?: UseQueryOptions | boolean
): MaybeQueryResult<TReturn>;

export function useQuery<
    TTable extends keyof AppSchema["tables"] & string,
    TInput extends ReadonlyJSONValue | undefined,
    TOutput extends ReadonlyJSONValue | undefined,
    TReturn = PullRow<TTable, AppSchema>
>(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    query: any,
    options?: UseQueryOptions | boolean
): QueryResult<TReturn> | MaybeQueryResult<TReturn> {
    return useQueryBase<TTable, TInput, TOutput, Schema, TReturn, AppContext>(
        query,
        options
    ) as QueryResult<TReturn>;
}

/**
 * Typed wrapper around Zero's `useSuspenseQuery()` hook.
 *
 * Like `useQuery` but integrates with React Suspense — the component will
 * suspend until the query has results.
 */
export function useSuspenseQuery<
    TTable extends keyof AppSchema["tables"] & string,
    TInput extends ReadonlyJSONValue | undefined,
    TOutput extends ReadonlyJSONValue | undefined,
    TReturn = PullRow<TTable, AppSchema>
>(
    query: QueryOrQueryRequest<TTable, TInput, TOutput, AppSchema, TReturn, AppContext>,
    options?: UseQueryOptions | boolean
): QueryResult<TReturn> {
    return useSuspenseQueryBase<TTable, TInput, TOutput, Schema, TReturn, AppContext>(
        query,
        options
    );
}
