import { clearCommand } from "./clear";
import { favoriteCommand } from "./favorite";
import { helpCommand } from "./help";
import { historyCommand } from "./history";
import { pingCommand } from "./ping";
import { joinCommand } from "./join";
import { leaveCommand } from "./leave";
import { loopCommand } from "./loop";
import { playCommand } from "./play";
import { pauseCommand } from "./pause";
import { nowPlayingCommand } from "./nowplaying";
import { npCommand } from "./np";
import { playlistCommand } from "./playlist";
import { qCommand } from "./q";
import { queueCommand } from "./queue";
import { removeCommand } from "./remove";
import { resumeCommand } from "./resume";
import { seekCommand } from "./seek";
import { shuffleCommand } from "./shuffle";
import { skipCommand } from "./skip";
import { statusCommand } from "./status";
import { stopCommand } from "./stop";
import { volumeCommand } from "./volume";

export const commands = [
  helpCommand,
  statusCommand,
  pingCommand,
  joinCommand,
  leaveCommand,
  playCommand,
  pauseCommand,
  nowPlayingCommand,
  npCommand,
  queueCommand,
  qCommand,
  resumeCommand,
  skipCommand,
  stopCommand,
  clearCommand,
  shuffleCommand,
  removeCommand,
  loopCommand,
  volumeCommand,
  seekCommand,
  historyCommand,
  favoriteCommand,
  playlistCommand,
];
