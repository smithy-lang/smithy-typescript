import type { EndpointParameters } from "@smithy/types";

/**
 * @internal
 */
export const resolveParamsForS3 = async (endpointParams: EndpointParameters) => {
  const bucket = (endpointParams?.Bucket as string) || "";
  const traits = getBucketTraits(bucket);

  if (typeof endpointParams.Bucket === "string") {
    endpointParams.Bucket = traits.encoded;
  }

  if (traits.isArn) {
    if (endpointParams.ForcePathStyle === true) {
      throw new Error("Path-style addressing cannot be used with ARN buckets");
    }
  } else if (
    !traits.isDnsCompatible ||
    (traits.hasDot && !String(endpointParams.Endpoint).startsWith("http:")) ||
    traits.hasUpperCase ||
    bucket.length < 3
  ) {
    endpointParams.ForcePathStyle = true;
  }

  if (endpointParams.DisableMultiRegionAccessPoints) {
    // inconsistent naming
    endpointParams.disableMultiRegionAccessPoints = true;
    endpointParams.DisableMRAP = true;
  }

  return endpointParams;
};

interface BucketTraits {
  encoded: string;
  isArn: boolean;
  isDnsCompatible: boolean;
  hasDot: boolean;
  hasUpperCase: boolean;
}

const MAX_BUCKET_TRAITS = 200;
const bucketTraits = new Map<string, BucketTraits>();

/**
 * The traits depend only on the bucket name, which repeats across requests.
 * An invalid ARN throws and is not saved.
 */
function getBucketTraits(bucket: string): BucketTraits {
  let traits = bucketTraits.get(bucket);
  if (!traits) {
    traits = {
      encoded: bucket.replace(/#/g, encodeURIComponent("#")).replace(/\?/g, encodeURIComponent("?")),
      isArn: isArnBucketName(bucket),
      isDnsCompatible: isDnsCompatibleBucketName(bucket),
      hasDot: bucket.indexOf(".") !== -1,
      hasUpperCase: bucket.toLowerCase() !== bucket,
    };
    if (bucketTraits.size >= MAX_BUCKET_TRAITS) {
      bucketTraits.clear();
    }
    bucketTraits.set(bucket, traits);
  }
  return traits;
}

const DOMAIN_PATTERN = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;
const IP_ADDRESS_PATTERN = /(\d+\.){3}\d+/;
const DOTS_PATTERN = /\.\./;
/**
 * @internal
 */
export const DOT_PATTERN = /\./;
/**
 * @internal
 */
export const S3_HOSTNAME_PATTERN = /^(.+\.)?s3(-fips)?(\.dualstack)?[.-]([a-z0-9-]+)\./;

/**
 * Determines whether a given string is DNS compliant per the rules outlined by
 * S3. Length, capitaization, and leading dot restrictions are enforced by the
 * DOMAIN_PATTERN regular expression.
 * @internal
 *
 * @see https://docs.aws.amazon.com/AmazonS3/latest/dev/BucketRestrictions.html
 */
export const isDnsCompatibleBucketName = (bucketName: string): boolean =>
  DOMAIN_PATTERN.test(bucketName) && !IP_ADDRESS_PATTERN.test(bucketName) && !DOTS_PATTERN.test(bucketName);

/**
 * @internal
 */
export const isArnBucketName = (bucketName: string): boolean => {
  // region and account are unused between service and bucket.
  const [arn, partition, service, , , bucket] = bucketName.split(":");

  const isArn = arn === "arn" && bucketName.split(":").length >= 6;
  const isValidArn = Boolean(isArn && partition && service && bucket);

  if (isArn && !isValidArn) {
    throw new Error(`Invalid ARN: ${bucketName} was an invalid ARN.`);
  }

  return isValidArn;
};
