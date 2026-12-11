FROM python:3.12-slim-trixie@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
ENV DEBIAN_FRONTEND=noninteractive PIP_DISABLE_PIP_VERSION_CHECK=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    texlive-luatex texlive-latex-extra texlive-science texlive-lang-other \
    texlive-fonts-recommended fonts-texgyre fonts-lmodern latexmk poppler-utils \
    && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir rosettex==1.0.10 pylatexenc==2.10 pypdf==7.3.1 pypdfium2==5.15.2 \
    && luaotfload-tool --update && rosettex --version
# Match the Latin/Greek fonts used by Rosettex's overlay and expose them to kpathsea.
RUN apt-get update && apt-get install -y --no-install-recommends fonts-noto-core fonts-noto-mono \
    && mkdir -p /usr/share/texlive/texmf-dist/fonts/truetype/public/northstar \
    && cp /usr/share/fonts/truetype/noto/NotoSerif-*.ttf /usr/share/fonts/truetype/noto/NotoSans-*.ttf /usr/share/texlive/texmf-dist/fonts/truetype/public/northstar/ \
    && mktexlsr && luaotfload-tool --update && rm -rf /var/lib/apt/lists/*
# Small optional TeX packages used by public arXiv articles. Fetch only at image build.
ADD --checksum=sha256:5684bfe87f5153ad9a05fb6c3df58ea06d6d0a3bee747c07f891b3206398bc66 https://mirrors.mit.edu/CTAN/systems/texlive/tlnet/archive/bbm.tar.xz /tmp/bbm.tar.xz
ADD --checksum=sha256:d65aec467bfb0b895af03d287d2869a18ee3fe53eeb14d77d8fe213932de8df1 https://mirrors.mit.edu/CTAN/systems/texlive/tlnet/archive/bbm-macros.tar.xz /tmp/bbm-macros.tar.xz
RUN python -c "import tarfile; t=tarfile.open('/tmp/bbm.tar.xz'); t.extractall('/usr/share/texlive/texmf-dist',members=[m for m in t if m.name.startswith('fonts/')],filter='data'); t=tarfile.open('/tmp/bbm-macros.tar.xz'); t.extractall('/usr/share/texlive/texmf-dist',members=[m for m in t if m.name.startswith('tex/')],filter='data')" \
    && mktexlsr && rm /tmp/bbm*.tar.xz
COPY sandbox.py /opt/northstar/sandbox.py
ENV HOME=/work ROSETTEX_TEXBIN=/usr/bin ROSETTEX_HOME=/work/.rosettex \
    TEXMFVAR=/work/.texcache TEXMFOUTPUT=/usr/share openin_any=p openout_any=p shell_escape=f
WORKDIR /work
USER 65534:65534
CMD ["sleep","1000"]
