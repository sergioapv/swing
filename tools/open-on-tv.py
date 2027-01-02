#!/usr/bin/env python3
"""Opens Swing! in the browser of a Samsung TV (2016 or newer) on your Wi-Fi.
    pip install samsungtvws
    python3 open-on-tv.py              finds the TV by itself
    python3 open-on-tv.py 192.168.1.50 if it can't (the address is in the TV's network settings)
The first time, the TV asks for permission: choose Allow. Some newer models no longer accept this command."""
import os, re, socket, sys, time
URL = 'https://sergioapv.github.io/swing/'

def find(wait=4):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.settimeout(wait); found = []
    for st in ('urn:samsung.com:device:RemoteControlReceiver:1', 'urn:schemas-upnp-org:device:MediaRenderer:1'):
        s.sendto(f'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: {st}\r\n\r\n'.encode(), ('239.255.255.250', 1900))
    end = time.time() + wait
    while time.time() < end:
        try: data, (ip, _) = s.recvfrom(4096)
        except OSError: break
        if re.search(rb'samsung', data, re.I) and ip not in found: found.append(ip)
    return found

def main():
    try: from samsungtvws import SamsungTVWS
    except ImportError: sys.exit('First run: pip install samsungtvws')
    tvs = sys.argv[1:2] or find()
    if not tvs: sys.exit('No Samsung TV found. Turn it on, use the same Wi-Fi, or give its address: python3 open-on-tv.py 192.168.1.50')
    token = os.path.expanduser('~/.swing-tv-token'); why = ''
    for ip in tvs:
        for port in (8002, 8001):
            try:
                print(f'Opening Swing! on {ip} (port {port}). If the TV asks, choose Allow…'); tv = SamsungTVWS(host=ip, port=port, token_file=f'{token}-{ip}', timeout=30, name='Swing'); tv.open_browser(URL); tv.close(); print('Sent. The TV browser should open now.'); return
            except Exception as e: why = f'{type(e).__name__}: {e}'
    sys.exit(f'The TV did not accept it ({why}).')
main()
