/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HttpRequest } from "@smithy/core/protocols";
import type { Logger, MetricsRecorder, StaticOperationSchema } from "@smithy/types";

import type { RequestIdentity } from "../identity";

/**
 * Key used to store framework or application state on a server request.
 *
 * @public
 */
export type UserAttributeKey = string | symbol;

/**
 * Mutable per-request attributes shared by framework components.
 *
 * @public
 */
export type UserAttributes = Map<UserAttributeKey, unknown>;

/**
 * Read-only view of per-request attributes.
 *
 * @public
 */
export type ReadonlyUserAttributes = ReadonlyMap<UserAttributeKey, unknown>;

/**
 * Framework request created by a supported server adapter.
 *
 * @public
 */
export interface ServerRequest<Identity extends RequestIdentity = RequestIdentity> {
  readonly request: Readonly<HttpRequest>;
  readonly identity: Readonly<Identity>;
  readonly userAttributes: UserAttributes;
}

/**
 * Runtime operation definition generated from the Smithy model.
 *
 * @public
 */
export type OperationDefinition = StaticOperationSchema;

/**
 * Framework context passed to an operation.
 *
 * @public
 */
export interface ServerOperationContext<Identity extends RequestIdentity = RequestIdentity, MetricsNative = unknown> {
  readonly request: Readonly<{
    readonly request: Readonly<HttpRequest>;
    readonly identity: Readonly<Identity>;
    readonly userAttributes: ReadonlyUserAttributes;
  }>;
  readonly operation: string;
  readonly operationDefinition: Readonly<OperationDefinition>;
  readonly identity: Readonly<Identity>;
  /**
   * The optional service logger. Defaults to a logger that discards messages.
   */
  readonly logger?: Logger;
  readonly metricsRecorder?: MetricsRecorder<MetricsNative>;
  readonly userAttributes: ReadonlyUserAttributes;
}

/**
 * Business implementation for one modeled operation.
 *
 * @public
 */
export type ServerOperation<
  Input,
  Output,
  Identity extends RequestIdentity = RequestIdentity,
  MetricsNative = unknown,
> = (input: Input, requestContext: ServerOperationContext<Identity, MetricsNative>) => Promise<Output>;
