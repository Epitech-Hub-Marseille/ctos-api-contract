# 0024 Text messages with an assistant, and orders in the name of a person

## Context

An AI that runs on its own has to be reachable where there is no voice system, and people give it orders. Its API key is
broad, so doing what anybody writes would hand every viewer the rights of the key.

## Decision

A key with the scopes `ai:shell` and `ai:messages` is an assistant. Signed-in people write to it
(`/assistants/{id}/messages`), it reads and answers through `/api/ai/{id}/messages`. The sender is the session, never
something written in the text. An assistant only writes to people who wrote to it.

A shell line may carry `onBehalfOf`, the number of a message. The line then does what both the key and the sender of that
message may do: doors need both clearances, profiles are the ones both may read, and a viewer may not act on devices or
look or listen through them. An order is good for ten minutes. The check is in the server, so a model that is talked into
something still cannot do more than the person could.

## Rejected

- Let the model decide from the role it is told: a message can argue with a model, it cannot argue with the server.
- Take orders from recognised faces or voices: both can be imitated with a photo or a recording.

## Limits

- `onBehalfOf` is set by the program that runs the assistant. A program that leaves it out acts with the key alone, so
  assistants must set it for every line that answers a message and must keep unprompted work to looking.
- Messages are kept in memory and are lost when the server restarts, 200 per assistant at most.
