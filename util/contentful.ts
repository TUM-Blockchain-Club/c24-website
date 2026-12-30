import Session from "@/model/session";
import Speaker from "@/model/speaker";

// Page size the Contentful API uses when no limit is given.
const PAGE_SIZE = 100;

interface ContentfulLink {
  sys: { type: string; linkType: string; id: string };
}

interface ContentfulEntry<Fields> {
  sys: { id: string };
  fields: Fields;
}

type ContentfulAsset = ContentfulEntry<{ file: { url: string } }>;

type SpeakerFields = Omit<Speaker, "profilePhoto"> & {
  profilePhoto?: ContentfulLink;
};

type SessionFields = Omit<Session, "speakers"> & {
  speakers?: ContentfulLink[];
};

interface ContentfulResponse<Fields> {
  total: number;
  items: ContentfulEntry<Fields>[];
  // Left out by Contentful when no item links to anything.
  includes?: {
    Entry?: ContentfulEntry<SpeakerFields>[];
    Asset?: ContentfulAsset[];
  };
}

const findAssetURL = (
  assets: ContentfulAsset[] = [],
  assetId?: string,
): string | undefined => {
  const asset = assets.find((assetObj) => assetObj.sys.id === assetId);

  return asset ? `https:${asset.fields.file.url}` : undefined;
};

const toSpeaker = (
  fields: SpeakerFields,
  assets?: ContentfulAsset[],
): Speaker => ({
  name: fields.name,
  description: fields.description,
  profilePhoto: findAssetURL(assets, fields.profilePhoto?.sys.id),
  url: fields.url,
  urlType: fields.urlType,
  priority: fields.priority,
});

const fetchEntries = async <Fields>(
  params: Record<string, string>,
): Promise<ContentfulResponse<Fields>> => {
  const spaceId = process.env.CONTENTFUL_SPACE_ID!;
  const environment = process.env.CONTENTFUL_ENV!;
  const url = new URL(
    `https://cdn.contentful.com/spaces/${spaceId}/environments/${environment}/entries`,
  );
  url.search = new URLSearchParams({
    ...params,
    access_token: process.env.CONTENTFUL_ACCESS_TOKEN!,
  }).toString();

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: process.env.CONTENTFUL_ACCESS_TOKEN!,
    },
  });

  // An error body has neither items nor a total, so pagination could never end.
  if (!res.ok) {
    throw new Error(
      `Contentful request for "${params.content_type}" failed: ${res.status} ${res.statusText}`,
    );
  }

  return res.json();
};

export const fetchSessions = async (): Promise<Session[]> => {
  const sessions: Session[] = [];

  for (let skip = 0; ; skip += PAGE_SIZE) {
    const { total, items, includes } = await fetchEntries<SessionFields>({
      content_type: "session",
      order: "fields.startTime",
      skip: skip.toString(),
    });

    for (const { fields } of items) {
      sessions.push({
        title: fields.title,
        track: fields.track,
        type: fields.type,
        startTime: fields.startTime,
        endTime: fields.endTime,
        room: fields.room,
        description: fields.description,
        isSpecialSession: fields.isSpecialSession,
        registrationLink: fields.registrationLink,
        // Links to unpublished speakers have no included entry; skip those.
        speakers: fields.speakers?.flatMap((link) => {
          const entry = includes?.Entry?.find(
            ({ sys }) => sys.id === link.sys.id,
          );
          return entry ? [toSpeaker(entry.fields, includes?.Asset)] : [];
        }),
      });
    }

    if (skip + PAGE_SIZE >= total) {
      return sessions;
    }
  }
};

export const fetchSpeakers = async (count?: number): Promise<Speaker[]> => {
  const speakers: Speaker[] = [];

  for (let skip = 0; ; skip += PAGE_SIZE) {
    const { total, items, includes } = await fetchEntries<SpeakerFields>({
      content_type: "speaker",
      order: "fields.priority,fields.name",
      skip: skip.toString(),
      ...(count && { limit: count.toString() }),
    });

    speakers.push(
      ...items.map(({ fields }) => toSpeaker(fields, includes?.Asset)),
    );

    if (count || skip + PAGE_SIZE >= total) {
      return speakers;
    }
  }
};
