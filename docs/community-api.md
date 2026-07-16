# Community API Quick Reference

The community system lets users create groups, chat together, and play games
in shared lobbies. Here's a quick rundown of all the endpoints and socket
events.

## Auth note

Every POST needs this shape in the request body:

```json
{ "auth": { "username": "...", "password": "..." }, "payload": <your data> }
```

GETs don't need auth.

## REST endpoints

| Method | Path                        | What it does                               |
| ------ | --------------------------- | ------------------------------------------ |
| GET    | `/api/community/list`       | get all communities                        |
| GET    | `/api/community/:id`        | get one community by id                    |
| POST   | `/api/community/create`     | create a new community                     |
| POST   | `/api/community/:id/join`   | request to join a community                |
| POST   | `/api/community/:id/leave`  | leave a community                          |
| POST   | `/api/community/:id/accept` | (owner only) accept a pending join request |
| POST   | `/api/community/:id/reject` | (owner only) reject a pending join request |
| POST   | `/api/community/:id/remove` | (owner only) remove a member               |
| GET    | `/api/community/:id/chat`   | get chat history for a community           |
| POST   | `/api/community/:id/chat`   | send a message to community chat           |
| GET    | `/api/community/:id/online` | get list of currently online members       |

## Socket events

| Event              | Direction       | What it does                                                  |
| ------------------ | --------------- | ------------------------------------------------------------- |
| `communityWatch`   | client → server | start watching a community for updates (join the socket room) |
| `communityLeave`   | client → server | stop watching a community (leave the socket room)             |
| `communityUpdated` | server → client | fired when membership changes (join, leave, accept, etc.)     |
| `lobbyUpdated`     | server → client | fired when a lobby in the community changes state             |
