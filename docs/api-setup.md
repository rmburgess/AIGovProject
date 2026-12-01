# Turning on the live helper on the public site

The Claude-hosted page already works with no setup. This is only for the Vercel link, so your professor can use the live helper without a Claude account.

## What it costs
The Anthropic API is billed separately from a Claude plan. It is pay as you go and needs prepaid credit. Check current prices at console.anthropic.com. The default model is `claude-haiku-5-5`, the smallest of the current models. A full scenario run is roughly 60 calls, so keep a few dollars of credit at most.

## Steps
1. Create an account at console.anthropic.com. Add a small amount of credit (a few dollars). Turn auto-reload OFF.
2. Set a monthly spend limit under Settings > Limits if the console offers one. Credit running out is your hard stop.
3. Create an API key (Settings > API keys). Name it `aigovproject`. Copy it once. Never paste it into the repo, a chat, or an email.
4. In Vercel: Project > Settings > Environment Variables. Add:
   - `ANTHROPIC_API_KEY` = your key
   - `ACCESS_CODE` = a code you make up, such as three random words. You give it to your professor.
   - optional `ANTHROPIC_MODEL` and `RATE_LIMIT` (see `api/sample.js`)
5. Redeploy (Deployments > the latest one > Redeploy), or push a commit.
6. Open the Vercel link. The Visit helper tab should now ask for the access code. If it still shows the click-through demo, the variables are not set for Production, or the redeploy has not finished.

## Safety notes
- Anyone with the code can spend your credit. Share it only with people who need it, and change it in Vercel when the course ends. Delete the key in the console when you are done.
- The page tells people not to type real health details or names. What they type goes to Anthropic's API. This project's code does not store or log it. Check Anthropic's current data policy before telling anyone more than that.
- Changing models means the earlier scenario results do not carry over. Run the 30 scenarios again from the How it is checked tab (it appears after you unlock the helper).
- Limits that matter: the rate limit counts per server instance, so it is a speed bump, not a guarantee. The credit balance is the real cap.
