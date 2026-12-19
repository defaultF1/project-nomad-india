# How to install NOMAD India

A step-by-step guide for people who have never done this before. You copy a few commands, answer two questions, and wait.

> **Honest note:** these steps follow exactly what the installer does, but the people behind this edition have not yet run them on a brand-new computer. If a step fails, please [open an issue](https://github.com/defaultF1/project-nomad-india/issues) and say which step.

## Before you start

You need:

- **A computer, not a phone.** A desktop or laptop that will stay switched on while you use NOMAD India.
- **Windows 10, Windows 11 or Ubuntu Linux.** Mac computers and Raspberry Pi are not supported yet.
- **A 64-bit Intel or AMD processor.** Almost every Windows PC made in the last ten years has one.
- **Enough memory.** On Ubuntu, 4 GB is the minimum and 8 GB is comfortable. On Windows, aim for 16 GB, because Windows and Linux share it. The AI Assistant needs 16 GB or more on either.
- **Free disk space.** About 10 GB for the app, plus whatever you choose to download later. Hindi Wikipedia without pictures is about 1 GB; the India map shows its size before you download it.
- **Internet, for the install only.** After that it works offline.

Phones, tablets and other laptops do not install anything. Once NOMAD India is running on one computer, they open it in a browser over your Wi-Fi (see [Use it from your phone](#use-it-from-your-phone)).

Pick the section for your computer:

- [I have Ubuntu](#if-you-have-ubuntu) (the simplest path)
- [I have Windows](#if-you-have-windows)

## If you have Ubuntu

1. **Open the Terminal.** Press `Ctrl` + `Alt` + `T`.

2. **Copy this whole block, paste it into the Terminal, and press Enter.** To paste in the Terminal, use `Ctrl` + `Shift` + `V`.

   ```bash
   sudo apt-get update && \
   sudo apt-get install -y curl && \
   curl -fsSL https://raw.githubusercontent.com/defaultF1/project-nomad-india/refs/heads/main/install/install_nomad.sh \
     -o install_nomad.sh && \
   sudo bash install_nomad.sh
   ```

3. **Type your computer password when asked, then press Enter.** Nothing appears on screen while you type. That is normal.

4. **Answer the two questions.** The installer asks whether you want to continue, and whether you accept the licence. Type `y` and press Enter each time. (The questions mention "Project NOMAD", the project this edition is built on.)

5. **Wait.** It downloads what it needs, which takes about 5 to 10 minutes on a normal connection. It is finished when you see a line saying the installation completed successfully.

6. **Open your browser and go to** `http://localhost:8080`

Now go to [First steps inside NOMAD India](#first-steps-inside-nomad-india).

## If you have Windows

NOMAD India runs on Linux. Windows has a built-in feature called WSL that runs Linux inside Windows, so you do not have to remove Windows or change how your PC starts. This path has more steps than Ubuntu; go slowly and do them in order.

### Step 1: Turn on Linux inside Windows

1. Click the Start button, type `PowerShell`, right-click **Windows PowerShell** and choose **Run as administrator**. Click **Yes**.

2. Paste this and press Enter:

   ```powershell
   wsl --install -d Ubuntu-24.04
   ```

3. **Restart your computer** when it asks.

4. After the restart, open **Ubuntu** from the Start menu. It asks you to create a username and a password. Choose anything you will remember. Nothing appears on screen while you type the password. That is normal.

The black window that says Ubuntu is your Linux window. The rest of this guide calls it **the Ubuntu window**.

### Step 2: Prepare Linux

1. In the Ubuntu window, paste this whole block and press Enter. Type your new Linux password if asked.

   ```bash
   sudo tee /etc/wsl.conf > /dev/null <<'EOF'
   [boot]
   systemd=true
   command="mount --make-rshared /"
   EOF
   ```

2. Open PowerShell again (a normal one is fine), paste this and press Enter:

   ```powershell
   wsl --shutdown
   ```

3. Open **Ubuntu** from the Start menu again. Closing and reopening the window is not enough; the command in step 2 is what makes the change take effect.

### Step 3: Install Docker

Docker is the tool that runs NOMAD India's parts. In the Ubuntu window, paste this block and press Enter:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

When it finishes, **close the Ubuntu window and open it again**.

### Step 4: Install NOMAD India

1. In the Ubuntu window, paste this whole block and press Enter:

   ```bash
   sudo apt-get update && \
   sudo apt-get install -y curl && \
   curl -fsSL https://raw.githubusercontent.com/defaultF1/project-nomad-india/refs/heads/main/install/install_nomad.sh \
     -o install_nomad.sh && \
   sudo bash install_nomad.sh
   ```

2. **Answer the two questions** with `y` and Enter: whether to continue, and whether you accept the licence. (They mention "Project NOMAD", the project this edition is built on.)

3. **Wait** about 5 to 10 minutes, until you see a line saying the installation completed successfully.

4. **Open your normal Windows browser** (Chrome, Edge) and go to `http://localhost:8080`

### After you restart Windows

NOMAD India starts again by itself once Linux is running. Open **Ubuntu** from the Start menu, wait a minute, then open `http://localhost:8080`.

## First steps inside NOMAD India

1. **Run Easy Setup.** The home screen offers a setup wizard. It asks which features you want and what to download. Start small: you can always add more later.
2. **Add Indian-language content.** In the content step, pick your language (for example Hindi) and choose the **Essential** tier to begin with.
3. **Download the India map.** Go to **Settings**, then **Maps Manager**, and click **Download India Map**. It shows the size before it starts.
4. **Open Emergency Numbers.** It is on the home screen and works straight away, with no download.
5. **Download the First Aid Manuals.** Open **First Aid Manuals** on the home screen and click **Download** on each one while you are still online.

Everything you download stays on the computer. After that you can switch the internet off.

## Use it from your phone

Other devices on the same Wi-Fi can open NOMAD India in a browser.

1. **Find the computer's address.** The installer prints it at the end, in a line like `http://192.168.1.25:8080`. If you missed it, type this in the Terminal (or the Ubuntu window) and use the first number it shows:

   ```bash
   hostname -I
   ```

2. **On your phone**, open the browser and type that address with `:8080` on the end, for example `http://192.168.1.25:8080`.

**On Windows there is one extra step,** because Windows blocks other devices by default. Open PowerShell as administrator and run these two commands, one after the other:

```powershell
netsh interface portproxy add v4tov4 listenport=8080 listenaddress=0.0.0.0 connectport=8080 connectaddress=127.0.0.1
```

```powershell
New-NetFirewallRule -DisplayName "NOMAD India 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow
```

On Windows, use your PC's Wi-Fi address instead of the one from `hostname -I`. To find it, type `ipconfig` in PowerShell and look for **IPv4 Address**. Some features, such as the offline library, open on other port numbers and need the same two commands repeated with that number.

NOMAD India has no password. Only use it on a Wi-Fi network you trust, and never open it to the internet.

## Starting, stopping, updating and removing

Type these in the Terminal on Ubuntu, or in the Ubuntu window on Windows.

| To do this | Type this |
|---|---|
| Start NOMAD India | `sudo bash /opt/project-nomad/start_nomad.sh` |
| Stop it | `sudo bash /opt/project-nomad/stop_nomad.sh` |
| Update it | Open **Settings**, then **Update**, inside NOMAD India |

To remove it completely:

```bash
curl -fsSL https://raw.githubusercontent.com/defaultF1/project-nomad-india/refs/heads/main/install/uninstall_nomad.sh -o uninstall_nomad.sh
```

```bash
sudo bash uninstall_nomad.sh
```

## If something goes wrong

| What you see | What to do |
|---|---|
| "This script is designed to run on Debian-based systems only" | You are not in Ubuntu. On Windows, make sure you pasted the command into the Ubuntu window, not PowerShell. |
| "Port 8080 is already in use" | Something else is using that number, or NOMAD India is already installed. If it is already installed, just open `http://localhost:8080`. Do not run the installer a second time on a working install; it resets its data. |
| The page at `localhost:8080` does not open | Wait two minutes and refresh. If it still does not open, run the Start command from the table above. |
| On Windows: an error mentioning "read-only file system" or "mount propagation" | Step 2 did not take effect. Repeat Step 2, including the `wsl --shutdown` line, then run the installer again. |
| On Windows: the AI Assistant fails with "port 11434 already in use" | Another copy of Ollama is running. If you installed Ollama for Windows, quit it from the icons near the clock. |
| A download inside NOMAD India stops | Check your internet connection and start it again. Large downloads continue from where they stopped. |

Still stuck? [Open an issue](https://github.com/defaultF1/project-nomad-india/issues) with your Windows or Ubuntu version, the step you were on, and the exact message you saw.
