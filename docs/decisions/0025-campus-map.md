# 0025 Campus map, localisation and missions

## Context
A Buddy should find its way around the building, open the doors it is allowed through, go where it is sent, and let an AI such as Monika do the sending. The building is known from the architect's plans (5-1, 5-2 and 5-3, 1:100), not from a survey, and the robot has no lidar.

## Decision
- One map per site, kept by the server: levels, places, a graph of nodes and ways, doors and lifts, in metres with x right and y up on every level (`src/campus.ts`). It is the digital twin; the plan pictures are only the background. The first map was read off the vector drawing of the plans (partitions, façade, the evacuation route the architect drew, door clearances) in `ctos-server/scripts/campus/`; each room outline is checked against the area the plan writes in the room (within a few percent) and each way and door against the wall lines of the plan, so it is good to about a metre. It says `verified: false` until somebody walks the building, and `approximate` on the few outlines that are only sized from a label (technical rooms, the lifts and stairs).
- The server owns the map, plans the routes and runs the missions. The robot owns its position and does the driving: it keeps a pose by dead reckoning, takes fixes and reports the pose in its telemetry. The server never moves the robot except through the robot's own orders.
- Routes are the shortest way over the graph, in steps: drive, door, lift. A way through a door goes through the position of the door. A keycard door is passable only when it has been marked autonomous, a manual door never, an open door always. A place behind a closed door is then reported as unreachable with the name of the door, and no path is invented.
- Autonomous doors reuse the pseudo doors of decision 0022: marking one creates its door record, the robot is stopped at the door, the server overrides it to open under the clearance of whoever sent the robot, waits for the robot to pass and locks it again. A refusal ends the mission with the reason, and every override is logged and alerted as before.
- Lifts are nodes that join levels. The robot cannot press a button: at a lift it stops, says that it needs help, and waits until a person or the console confirms the level it reached. Its pose is then set to that stop.
- Localisation is dead reckoning with fixes. The robot integrates the moves it makes, and its confidence falls with the distance. Fixes: the charging station (the robot is there whenever it charges), the lift stop once a person confirms the level, and an operator or an AI saying where it stands. Passing a door and fixed cameras could correct it too, neither does yet. A robot with confidence below 0.3 refuses to drive routes on its own until it has a fix, and the server refuses to send it.
- Wheel encoders and the body IMU are not used yet: they have not been read on a robot. The estimator takes the distance and turn that the robot reports having done.
- The robot refuses a route when it is not localised, is on another level than the route, has a leg longer than 20 m, is returning to base or following somebody, or cannot read its floor sensors. It drives in pieces of at most 4 m and ends the route on `stop`, on any other order that moves it, when the floor under it changes (the rule of following, decision 0011), when a piece fails or takes more than 20 s plus 10 s a metre, when the app leaves the screen and when the link drops.
- The robot's orders are `follow_route` (answers at once, telemetry carries `route`, `routeId`, `routeNote`), `set_pose` and `set_dock_pose`. Its pose is in the telemetry as `poseLevel`, `poseX`, `poseY`, `poseHeadingDeg`, `poseConfidence` and `poseSource`.
- Keys get two scopes: `map:read` and `map:navigate`. Sending a robot also needs the right to command it. The shell has `where`, `places`, `goto <place>`, `locate <place>` and `route` and so does the MCP server, which is how Monika goes places.

## Alternatives rejected
- Driving the robot leg by leg from the server: a lost link would leave it mid-route, and orders time out after 30 seconds.
- Free-space planning on a grid from the plan pictures: the plans are drawings with furniture and legends, not an occupancy map. A graph the operators can correct is simpler and checkable.
- A door that opens for the robot without the clearance rules: it would be a second permission system.

## Trade-offs
- Straight legs between nodes do not avoid people or objects. Nothing but the floor sensors stops the robot, like following (decision 0011). It is for staff-supervised use until it has been tried.
- Dead reckoning drifts. Between fixes the position is a guess, and the confidence says how bad.
- The first map is approximate. Doors are all unmarked, so only open ways are used until an admin marks doors.
- The charging station is assumed in the Ionis hall until it is measured.

## Not verified
Nothing here has run on a robot. The server logic and the robot logic are tested against fakes.
