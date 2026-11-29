import type { Metadata } from "next";
import { Doc, H2 } from "@/components/Doc";
import { Figure } from "@/components/paper";
import { MonolithFig, RoundFig, LiveLog } from "@/components/home/live";
import { HintSchedule } from "@/components/HintSchedule";

export const metadata: Metadata = { title: "The Vault - live mission page", description: "Both vaults live: the RSA-2048 Monolith and this week's staged round, hint schedule and attempt log." };

export default function Vault() {
  return (
    <Doc art="plates/vault_engraving" kicker="Live mission" title="The Vault" lede="Two locks. One has held since 1991. The other changes every week.">
      <Figure n={1} caption="The Monolith - permanent jackpot, released only for p·q = RSA-2048."><MonolithFig /></Figure>
      <Figure n={2} caption="This week's round - stage progress and lock."><RoundFig /></Figure>
      <H2>Hint schedule</H2>
      <HintSchedule />
      <Figure n={3} caption="Attempt log, live."><LiveLog /></Figure>
    </Doc>
  );
}
