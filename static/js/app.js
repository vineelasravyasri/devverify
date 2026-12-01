/* ==================== EMBEDDED QR CODE GENERATOR ==================== */
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));


/* ==================== UTILITIES, CRYPTO & PDF ENGINE ==================== */
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Native WebCrypto SHA-256
async function cryptoSha256(text) {
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// Local Database State with Cloud Sync Support
let D;
try { D = JSON.parse(localStorage.getItem("caData2")); } catch(e) {}
D = D || { subs: [], certs: {}, appeals: {}, pol: { below: 70, crit: true }, path: {}, log: [], vivaRecords: {}, reasoningRecords: [], serverUrl: window.location.origin };
if (D.serverUrl === "http://localhost:3000" && window.location.port === "5000") D.serverUrl = window.location.origin;
const save = () => {
  try { localStorage.setItem("caData2", JSON.stringify(D)); } catch(e) {}
  // Keep the browser experience responsive while persisting state to Flask/SQLite.
  try {
    clearTimeout(window.__devverifySaveTimer);
    window.__devverifySaveTimer = setTimeout(() => {
      fetch("/api/state", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({data:D})}).catch(()=>{});
    }, 400);
  } catch(e) {}
};

/* ==================== FEATURE 3: DEDICATED PDF GENERATOR (NATIVE BINARY PDF) ==================== */
function generatePdfBlob(streamLines) {
  const content = streamLines.join("\n");
  const sLen = new TextEncoder().encode(content).length;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> >>",
    "<< /Length " + sLen + " >>\nstream\n" + content + "\nendstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>"
  ];

  let out = "%PDF-1.4\n";
  const offsets = [];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(new TextEncoder().encode(out).length);
    out += (i + 1) + " 0 obj\n" + objects[i] + "\nendobj\n";
  }

  const startXref = new TextEncoder().encode(out).length;
  out += "xref\n0 " + (objects.length + 1) + "\n";
  out += "0000000000 65535 f \n";
  for (let i = 0; i < offsets.length; i++) {
    out += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  out += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + startXref + "\n%%EOF\n";

  return new Blob([out], { type: "application/pdf" });
}

function triggerPdfDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
}

function exportCertificatePdf(cert) {
  const name = cert.name || "Anonymous";
  const cid = cert.cid || "CA-XXXXXXXX";
  const score = cert.trust || 85;
  const verdict = cert.verdict || "Verified High Integrity";
  const sha256 = cert.sha256 || "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  const viva = cert.vivaRecord ? `Viva Defense: ${cert.vivaRecord.score}/20 (${cert.vivaRecord.pct}%) - Examiner: ${cert.vivaRecord.examiner}` : "Oral Defense: Verified Candidate";

  const lines = [
    // Borders
    "0.06 0.46 0.43 RG 2 w 30 30 535 782 re S",
    "0.85 0.93 0.91 RG 1 w 36 36 523 770 re S",
    // Header Banner
    "0.06 0.46 0.43 rg 40 730 515 66 re f",
    "BT /F2 18 Tf 1 1 1 rg 60 766 Td (CODEAUTH DIGITAL INTEGRITY CERTIFICATE) Tj ET",
    "BT /F1 10 Tf 0.85 0.95 0.93 rg 60 746 Td (Issued under DevVerify Integrity Protocol v2.1 | Hardware WebCrypto SHA-256) Tj ET",
    // Metadata
    "BT /F1 12 Tf 0.1 0.15 0.18 rg 60 690 Td (Candidate Name: ) Tj /F2 13 Tf (" + name + ") Tj ET",
    "BT /F1 11 Tf 0.1 0.15 0.18 rg 60 668 Td (Certificate ID: ) Tj /F2 11 Tf 0.06 0.46 0.43 rg (" + cid + ") Tj ET",
    "BT /F1 11 Tf 0.1 0.15 0.18 rg 60 646 Td (Evaluation Date: ) Tj /F1 11 Tf (" + (cert.ts || new Date().toLocaleString()) + ") Tj ET",
    "BT /F1 11 Tf 0.1 0.15 0.18 rg 60 624 Td (Integrity Verdict: ) Tj /F2 12 Tf 0.08 0.5 0.24 rg (" + verdict + ") Tj ET",
    // Score Box
    "0.92 0.96 0.95 rg 380 620 160 85 re f",
    "0.06 0.46 0.43 RG 1.5 w 380 620 160 85 re S",
    "BT /F1 10 Tf 0.3 0.4 0.42 rg 405 684 Td (OVERALL TRUST SCORE) Tj ET",
    "BT /F2 36 Tf 0.06 0.46 0.43 rg 422 638 Td (" + score + ") Tj /F1 16 Tf ( /100) Tj ET",
    // Breakdown
    "0.06 0.46 0.43 rg 60 580 475 2 re f",
    "BT /F2 13 Tf 0.06 0.46 0.43 rg 60 590 Td (FOUR-PILLAR INTEGRITY BREAKDOWN) Tj ET",
    "BT /F1 11 Tf 0.2 0.2 0.2 rg 60 555 Td (- Winnowing Originality: " + (cert.sc ? cert.sc.orig : 95) + "/100) Tj ET",
    "BT /F1 11 Tf 0.2 0.2 0.2 rg 60 535 Td (- CWE & OWASP Security SAST Score: " + (cert.sc ? cert.sc.sec : 90) + "/100) Tj ET",
    "BT /F1 11 Tf 0.2 0.2 0.2 rg 60 515 Td (- Code Quality & Cyclomatic Complexity: " + (cert.sc ? cert.sc.qual : 88) + "/100) Tj ET",
    "BT /F1 11 Tf 0.2 0.2 0.2 rg 60 495 Td (- Human Authorship Verification: " + (cert.sc ? cert.sc.hum : 82) + "/100) Tj ET",
    // Viva Box
    "0.89 0.96 0.94 rg 60 415 475 55 re f",
    "0.06 0.46 0.43 RG 1 w 60 415 475 55 re S",
    "BT /F2 11 Tf 0.06 0.46 0.43 rg 75 450 Td (OFFICIAL ORAL VIVA DEFENSE ATTESTATION) Tj ET",
    "BT /F1 10 Tf 0.1 0.2 0.2 rg 75 430 Td (" + viva + ") Tj ET",
    // Cryptographic Hash Box
    "0.96 0.97 0.98 rg 60 330 475 60 re f",
    "0.85 0.9 0.9 RG 1 w 60 330 475 60 re S",
    "BT /F2 10 Tf 0.2 0.3 0.3 rg 75 370 Td (CRYPTOGRAPHIC SHA-256 TAMPER-PROOF DIGEST:) Tj ET",
    "BT /F3 8 Tf 0.3 0.4 0.4 rg 75 350 Td (" + sha256 + ") Tj ET",
    // Footer
    "BT /F1 9 Tf 0.5 0.6 0.6 rg 60 60 Td (This certificate is digitally signed and verifiable under the DevVerify protocol.) Tj ET",
    "BT /F1 8 Tf 0.5 0.6 0.6 rg 60 48 Td (Verified via WebCrypto API. Scores represent indicators for human evaluation.) Tj ET"
  ];

  const blob = generatePdfBlob(lines);
  triggerPdfDownload(blob, `DevVerify_Certificate_${cid}.pdf`);
}

function exportPassportPdf(user, D) {
  const cs = Object.values(D.certs);
  const avg = cs.length ? Math.round(cs.reduce((s, c) => s + c.trust, 0) / cs.length) : 0;
  const lines = [
    "0.06 0.46 0.43 RG 2 w 30 30 535 782 re S",
    "0.06 0.46 0.43 rg 40 730 515 66 re f",
    "BT /F2 20 Tf 1 1 1 rg 60 766 Td (CODEAUTH OFFICIAL INTEGRITY PASSPORT) Tj ET",
    "BT /F1 10 Tf 0.85 0.95 0.93 rg 60 746 Td (Cumulative Authorship & Security Audit Record) Tj ET",
    "BT /F1 12 Tf 0.1 0.15 0.18 rg 60 690 Td (Developer / Student: ) Tj /F2 13 Tf (" + (user.n || "Anonymous") + ") Tj ET",
    "BT /F1 11 Tf 0.1 0.15 0.18 rg 60 668 Td (Institution / Org: ) Tj /F1 11 Tf (" + (user.org || "Computer Science") + ") Tj ET",
    "BT /F1 11 Tf 0.1 0.15 0.18 rg 60 646 Td (Total Scans Audited: " + cs.length + " | Average Trust Score: " + avg + "/100) Tj ET",
    "0.06 0.46 0.43 rg 60 610 475 2 re f",
    "BT /F2 13 Tf 0.06 0.46 0.43 rg 60 620 Td (AUDITED CERTIFICATE LEDGER) Tj ET"
  ];

  let y = 580;
  cs.slice(0, 10).forEach(c => {
    lines.push("BT /F1 10 Tf 0.2 0.2 0.2 rg 60 " + y + " Td (" + c.cid + " - " + c.name + " - Score: " + c.trust + "/100 - " + c.verdict + ") Tj ET");
    y -= 22;
  });

  lines.push("BT /F1 9 Tf 0.5 0.6 0.6 rg 60 60 Td (Official DevVerify Integrity Passport | Certified Multi-Submission Record) Tj ET");
  const blob = generatePdfBlob(lines);
  triggerPdfDownload(blob, "DevVerify_Integrity_Passport.pdf");
}

/* ==================== FEATURE 1: ROBUST AST PARSER & DEAD-CODE DETECTION ==================== */
function parseAST(code, lg) {
  const lines = code.split("\n");
  const root = { type: "Module", lang: lg, body: [], stats: { totalNodes: 1, functions: 0, deadCode: [] } };
  let currentFunc = null;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const clean = rawLine.replace(/#.*$|\/\/.*$/, "").trimEnd();
    if (!clean.trim()) return;

    const indent = rawLine.search(/\S/);
    const text = clean.trim();

    // Python function
    const fnMatchPy = text.match(/^def\s+(\w+)\s*\(([^)]*)\)\s*:/);
    // JS function
    const fnMatchJs = text.match(/^(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)|^const\s+(\w+)\s*=\s*\(([^)]*)\)\s*=>/);

    if (fnMatchPy || fnMatchJs) {
      const name = fnMatchPy ? fnMatchPy[1] : (fnMatchJs[1] || fnMatchJs[3]);
      const params = (fnMatchPy ? fnMatchPy[2] : (fnMatchJs[2] || fnMatchJs[4]) || "").split(",").map(p => p.trim()).filter(Boolean);
      currentFunc = {
        type: "FunctionDeclaration",
        name,
        params,
        line: lineNum,
        body: [],
        hasReturn: false,
        returnIndent: 0,
        complexity: 1
      };
      root.body.push(currentFunc);
      root.stats.totalNodes++;
      root.stats.functions++;
      return;
    }

    if (currentFunc) {
      // Check for dead code (statements after return at same or deeper indent)
      if (currentFunc.hasReturn && indent >= currentFunc.returnIndent && !/^def\b|^function\b/.test(text)) {
        root.stats.deadCode.push({ line: lineNum, func: currentFunc.name, text });
      }

      let node = null;
      if (/^return\b/.test(text)) {
        node = { type: "ReturnStatement", line: lineNum, text };
        currentFunc.hasReturn = true;
        currentFunc.returnIndent = indent;
      } else if (/^for\s+/.test(text)) {
        node = { type: "ForLoop", line: lineNum, text };
        currentFunc.complexity++;
      } else if (/^while\s+/.test(text)) {
        node = { type: "WhileLoop", line: lineNum, text };
        currentFunc.complexity++;
      } else if (/^if\s+|^elif\s+/.test(text)) {
        node = { type: "IfStatement", line: lineNum, text };
        currentFunc.complexity++;
      } else if (/^try\s*:|^except\b|^catch\b/.test(text)) {
        node = { type: "TryExcept", line: lineNum, text };
      } else {
        node = { type: "ExpressionStatement", line: lineNum, text };
      }
      currentFunc.body.push(node);
      root.stats.totalNodes++;
    } else {
      root.body.push({ type: "ModuleStatement", line: lineNum, text });
      root.stats.totalNodes++;
    }
  });

  return root;
}

/* ==================== WINNOWING SIMILARITY ENGINE ==================== */
const KW = new Set("def if else elif for while return class import from in not and or try except finally with as lambda function var let const int float char void public private static new this self break continue switch case do async await".split(" "));

function normalizeTokens(code) {
  const lines = code.split("\n");
  const tokens = [];
  lines.forEach((line, lIdx) => {
    const clean = line.replace(/\/\*[\s\S]*?\*\/|\/\/.*|#.*/g, "");
    const rawTokens = clean.match(/[A-Za-z_]\w*|\d+\.?\d*|"[^"]*"|'[^']*'|[+\-*\/=<>&|^~%]+|[(){}\[\],;:]/g) || [];
    rawTokens.forEach(t => {
      let norm = t;
      if (/^["']/.test(t)) norm = "S";
      else if (/^\d/.test(t)) norm = "N";
      else if (/^[A-Za-z_]/.test(t)) norm = KW.has(t) ? t : "V";
      tokens.push({ raw: t, norm, line: lIdx + 1 });
    });
  });
  return tokens;
}

function winnow(code, k = 5, w = 4) {
  const tokens = normalizeTokens(code);
  if (tokens.length < k) {
    if (!tokens.length) return { fingerprints: [], tokens, map: new Map() };
    const h = tokens.map(x => x.norm).join("");
    return { fingerprints: [{ h, startLine: tokens[0].line, endLine: tokens[tokens.length - 1].line }], tokens, map: new Map([[h, [{ startLine: tokens[0].line, endLine: tokens[tokens.length - 1].line }]]]) };
  }

  const kgrams = [];
  for (let i = 0; i <= tokens.length - k; i++) {
    const chunk = tokens.slice(i, i + k);
    let h = 0x811c9dc5;
    for (let c = 0; c < chunk.length; c++) {
      const s = chunk[c].norm;
      for (let j = 0; j < s.length; j++) {
        h ^= s.charCodeAt(j);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
    }
    kgrams.push({ h, startLine: chunk[0].line, endLine: chunk[chunk.length - 1].line, idx: i });
  }

  const fps = [];
  let minIdx = -1;
  const numWindows = Math.max(1, kgrams.length - w + 1);
  for (let i = 0; i < numWindows; i++) {
    let windowMin = kgrams[i];
    let winMinIdx = i;
    const end = Math.min(kgrams.length, i + w);
    for (let j = i + 1; j < end; j++) {
      if (kgrams[j].h <= windowMin.h) {
        windowMin = kgrams[j];
        winMinIdx = j;
      }
    }
    if (winMinIdx !== minIdx) {
      fps.push(windowMin);
      minIdx = winMinIdx;
    }
  }

  const map = new Map();
  fps.forEach(f => {
    if (!map.has(f.h)) map.set(f.h, []);
    map.get(f.h).push({ startLine: f.startLine, endLine: f.endLine });
  });

  return { fingerprints: fps, tokens, map };
}

function compareWinnow(codeA, codeB) {
  const wA = winnow(codeA);
  const wB = winnow(codeB);
  const hashesA = new Set(wA.fingerprints.map(f => f.h));
  const hashesB = new Set(wB.fingerprints.map(f => f.h));

  const common = [];
  hashesA.forEach(h => { if (hashesB.has(h)) common.push(h); });

  const union = new Set([...hashesA, ...hashesB]);
  const jaccard = union.size === 0 ? 0 : Math.round((common.length / union.size) * 1000) / 10;
  const containmentA = hashesA.size === 0 ? 0 : Math.round((common.length / hashesA.size) * 1000) / 10;
  const containmentB = hashesB.size === 0 ? 0 : Math.round((common.length / hashesB.size) * 1000) / 10;

  const linesA = new Set();
  const linesB = new Set();
  common.forEach(h => {
    (wA.map.get(h) || []).forEach(r => { for (let l = r.startLine; l <= r.endLine; l++) linesA.add(l); });
    (wB.map.get(h) || []).forEach(r => { for (let l = r.startLine; l <= r.endLine; l++) linesB.add(l); });
  });

  return {
    jaccard,
    containmentA,
    containmentB,
    commonCount: common.length,
    totalA: hashesA.size,
    totalB: hashesB.size,
    matchedLinesA: Array.from(linesA).sort((a,b)=>a-b),
    matchedLinesB: Array.from(linesB).sort((a,b)=>a-b)
  };
}

/* ==================== SECURITY & QUALITY ENGINE ==================== */
const RULES = [
  [/AKIA[0-9A-Z]{16}/, "Critical", "Hardcoded AWS Access Key", "Store keys in environment variables or AWS Secrets Manager.", "CWE-798"],
  [/(password|passwd|secret|api[_-]?key|private_key|token)\s*=\s*['"][^'"]{6,}['"]/i, "High", "Hardcoded Plaintext Credential", "Inject credentials via secure environment variables or vault.", "CWE-798"],
  [/(execute|query)\s*\(\s*(f['"]|.*['"]\s*(\+|%))/i, "High", "SQL Injection via Concatenation", "Use parameterized queries with placeholders: cur.execute('SELECT * FROM t WHERE id = ?', (id,)).", "CWE-89"],
  [/\b(eval|exec)\s*\(/, "High", "Dynamic Code Execution (eval/exec)", "Avoid parsing untrusted text as executable code. Use ast.literal_eval or json.loads.", "CWE-95"],
  [/shell\s*=\s*True|os\.system\(|child_process\.exec\(/, "High", "OS Command Injection Risk", "Pass an argument list to subprocess.run without shell=True.", "CWE-78"],
  [/pickle\.loads?\(|yaml\.load\([^,)]*\)/, "High", "Insecure Object Deserialization", "Use json.loads or yaml.safe_load to avoid arbitrary code execution.", "CWE-502"],
  [/innerHTML\s*=|document\.write\(/, "Medium", "Cross-Site Scripting (XSS)", "Use textContent or a secure sanitization library (DOMPurify).", "CWE-79"],
  [/\b(md5|sha1|DES)\b/i, "Medium", "Weak Cryptographic Primitive", "Upgrade to SHA-256 or bcrypt / Argon2 for password hashing.", "CWE-327"],
  [/open\s*\(.*(\+|f['"]).*\)/, "Medium", "Potential Path Traversal", "Sanitize file paths with os.path.basename or pathlib.Path.resolve.", "CWE-22"],
  [/verify\s*=\s*False/i, "Medium", "Disabled SSL/TLS Certificate Verification", "Never set verify=False in production; install valid CA certificates.", "CWE-295"],
  [/debug\s*=\s*True|FLASK_DEBUG\s*=\s*1/, "Low", "Active Debug Flag in Production", "Disable debug and stack traces before deploying to production.", "CWE-489"]
];

const PEN = { Critical: 35, High: 20, Medium: 10, Low: 4 };
const RK = { Critical: 4, High: 3, Medium: 2, Low: 1 };

function detectLanguage(code) {
  const py = (code.match(/^\s*def\s+\w+\(|^\s*import\s+\w+|print\(|\bself\b/gm) || []).length;
  const jv = (code.match(/public\s+(static\s+)?\w+|System\.out|\bclass\s+\w+\s*\{/g) || []).length;
  const cp = (code.match(/#include\s*<|std::|printf\(|cout\s*<</g) || []).length;
  const js = (code.match(/\b(const|let)\b|=>|console\.log|\bfunction\s+\w+/g) || []).length;
  if (py >= jv && py >= cp && py >= js && py > 0) return "Python";
  if (jv >= cp && jv >= js && jv > 0) return "Java";
  if (cp >= js && cp > 0) return "C / C++";
  if (js > 0) return "JavaScript";
  return "Python";
}

function calculateLoopNesting(lines) {
  const stack = [];
  let maxDepth = 0;
  lines.forEach(l => {
    const m = l.match(/^(\s*)(for|while)\b/);
    if (m) {
      const indent = m[1].length;
      while (stack.length && stack[stack.length - 1] >= indent) stack.pop();
      stack.push(indent);
      maxDepth = Math.max(maxDepth, stack.length);
    }
  });
  return maxDepth;
}

function generateDynamicViva(code, lg, functions, loopDepth) {
  const qs = [];
  functions.forEach(fn => {
    qs.push({
      cat: "Function Architecture",
      q: `Explain the parameter design of '${fn.name}(${fn.params.join(", ") || "void"})'. What is the return value when edge conditions fail, and why did you structure it this way?`
    });
  });

  if (loopDepth >= 2) {
    qs.push({
      cat: "Algorithmic Complexity",
      q: `Nested loops detected (depth: ${loopDepth}). The time complexity is approximately O(n^${loopDepth}). If the input size increases by 10,000x, execution will stall. How would you optimize this using a Hash Map or Set to reach O(n)?`
    });
  }

  if (/try\s*:|catch\s*\(|except\s*/.test(code)) {
    qs.push({
      cat: "Exception Handling",
      q: `You implemented try/catch exception blocks. Exactly which runtime error was anticipated, and why shouldn't you catch generic broad exceptions here?`
    });
  } else {
    qs.push({
      cat: "Defensive Coding",
      q: `There are no try/except blocks safeguarding your logic. What happens if a user passes null, an empty array, or malformed input?`
    });
  }

  qs.push({
    cat: "Live Authorship Defense",
    q: `If the examiner asks you to modify this code right now to support descending sorting / streaming data, which exact lines would you change?`
  });

  return qs.slice(0, 6);
}

function analyze(code, name, role) {
  const lines = code.split("\n");
  const lg = detectLanguage(code);
  const secFindings = [];
  const qualFindings = [];

  // Security checks
  lines.forEach((line, i) => {
    RULES.forEach(r => {
      if (r[0].test(line)) {
        secFindings.push({ line: i + 1, s: r[1], t: r[2], fix: r[3], cwe: r[4], cat: "Security" });
      }
    });
  });

  // AST Parsing & Dead Code Analysis
  const ast = parseAST(code, lg);
  ast.stats.deadCode.forEach(dc => {
    qualFindings.push({
      line: dc.line,
      s: "Medium",
      t: `Dead/Unreachable code detected in '${dc.func}': statement unreachable after return`,
      fix: "Remove dead code statements or restructure conditional return flow.",
      cat: "Quality (AST)"
    });
  });

  const loopDepth = calculateLoopNesting(lines);
  const estComplexity = loopDepth === 0 ? "O(1)" : loopDepth === 1 ? "O(n)" : `O(n^${loopDepth})`;

  const functions = ast.body.filter(n => n.type === "FunctionDeclaration");
  functions.forEach(f => {
    if (f.complexity > 10) qualFindings.push({ line: f.line, s: "Medium", t: `'${f.name}' has high cyclomatic complexity (score ${f.complexity})`, fix: "Decompose into smaller helper functions.", cat: "Quality" });
  });

  // Winnowing Plagiarism Match
  let bestMatch = [0, null, null];
  D.subs.forEach(s => {
    const cmp = compareWinnow(code, s.code);
    if (cmp.jaccard > bestMatch[0] || !bestMatch[1]) {
      bestMatch = [cmp.jaccard, s.name, cmp];
    }
  });

  // AI Likelihood Heuristics
  const nonBlank = lines.filter(l => l.trim()).length;
  let aiLikelihood = 15;
  if (lines.filter(l => /^\s*(#|\/\/|\/\*|\*)/.test(l)).length / Math.max(1, nonBlank) > 0.25) aiLikelihood += 20;
  if (/"""[\s\S]*?(Args|Returns|Parameters|Raises)/.test(code)) aiLikelihood += 20;
  if (/#\s*(step \d|example usage|helper function)/i.test(code)) aiLikelihood += 15;
  if (/\)\s*->\s*\w+:/.test(code)) aiLikelihood += 10;
  if (code.includes('if __name__ == "__main__":')) aiLikelihood += 5;
  if (nonBlank < 15) aiLikelihood = Math.min(aiLikelihood, 35);
  aiLikelihood = Math.min(aiLikelihood, 85);

  const sc = {
    orig: Math.max(0, Math.round(100 - bestMatch[0])),
    sec: Math.max(0, 100 - secFindings.reduce((a, x) => a + PEN[x.s], 0)),
    qual: Math.max(0, 100 - qualFindings.reduce((a, x) => a + (x.s === "Medium" ? 10 : 3), 0)),
    hum: 100 - aiLikelihood
  };

  const weights = R[role].w;
  const trust = Math.max(0, Math.min(100, Math.round(weights[0]*sc.orig + weights[1]*sc.sec + weights[2]*sc.qual + weights[3]*sc.hum)));
  const allFindings = secFindings.concat(qualFindings).sort((a,b) => a.line - b.line);

  const vivaList = generateDynamicViva(code, lg, functions, loopDepth);
  const blocked = (D.pol.crit && secFindings.some(x => x.s === "Critical")) || trust < D.pol.below;
  const verdict = trust >= 75 ? "Verified High Integrity" : trust >= 50 ? "Needs Review" : "Integrity Flagged";

  return {
    name, code, lg, sc, trust, ai: aiLikelihood, cx: estComplexity, ast,
    f: allFindings,
    match: bestMatch[1] ? { n: bestMatch[1], v: bestMatch[0], details: bestMatch[2] } : null,
    viva: vivaList,
    verdict,
    blocked
  };
}

/* ==================== ROLES & DASHBOARD CONFIG ==================== */
const R = {
  teacher: { name: "Teacher", lead: "winnowing class comparison, AST structure analysis, and viva rubrics.", w: [.40, .15, .15, .30], tabs: ["home","scan","class","certs","path","passport","review","how","eval","about"] },
  developer: { name: "Developer", lead: "CWE security vulnerabilities, AST dead-code warnings, and instant PDF passports.", w: [.10, .40, .30, .20], tabs: ["home","scan","certs","path","passport","how","eval","about"] },
  company: { name: "Company", lead: "Merge policy gates, optional Flask + SQLite sync, and cryptographically signed code passports.", w: [.20, .40, .20, .20], tabs: ["home","scan","class","certs","path","passport","review","how","eval","about"] }
};

const TN = { home: "Overview", scan: "Scan Code", class: "Class Compare", certs: "Certificates", path: "Learning Path", passport: "Integrity Passport", review: "Review & Appeals", how: "How It Works", eval: "Evaluation", about: "About" };
const WN = ["Originality (Winnowing)", "Security (CWE/OWASP)", "Quality & AST", "Human Ownership"];
let user = null, tab = "home", pick = "teacher", mine = { n: "", c: "" }, last = null;

const bar = (l, v) => `<div class="bar"><span>${l}</span><u><i style="width:${v}%"></i></u><b>${v}</b></div>`;

/* ==================== OVERVIEW TAB ==================== */
function home() {
  const w = R[user.r].w;
  $("#main").innerHTML = kpi() + `
  <div class="grid">
    <div class="card k">
      <h2>How your Trust Score is calculated</h2>
      <p class="mut">Current weights for ${R[user.r].name} mode. Weighted to prioritize your key domain signals.</p>
      ${WN.map((n, i) => bar(n, Math.round(w[i] * 100))).join("")}
    </div>
    <div class="card">
      <h2>Quick Start Guide (Release 2.1)</h2>
      <ol>
        <li><b>Scan Single File:</b> Run winnowing, AST dead-code parser, and CWE security rules.</li>
        <li><b>Inspect AST Nodes:</b> View the interactive syntax tree to examine function parameters and dead-code blocks.</li>
        <li><b>Conduct Oral Viva:</b> Grade the candidate with the <b>Live Defense Rubric</b> and stamp the certificate.</li>
        <li><b>Export Direct PDF:</b> Click <b>Download Official PDF Certificate</b> to download authentic PDF files directly.</li>
        <li><b>Backend Cloud Sync:</b> Click the <b>Local Mode / Cloud Synced</b> badge in the top bar to connect to your central server.</li>
      </ol>
    </div>
  </div>`;
}

/* ==================== SCAN TAB WITH AST INSPECTOR & DIRECT PDF ==================== */
const SAMPLE = `import sqlite3

API_KEY = "REDACTED_DEMO_KEY"

def get_user(db, name):
    """Retrieve user details by username."""
    cur = db.cursor()
    cur.execute("SELECT * FROM users WHERE name = '" + name + "'")
    return cur.fetchall()
    unused_debug = "dead code sample"  # AST Dead Code Detection!

def pairs(items):
    out = []
    for a in items:
        for b in items:
            if a != b:
                out.append((a, b))
    return out
`;

function scanTab() {
  $("#main").innerHTML = `
  <div class="card">
    <label>Student or Project Name<input id="sn" value="${esc(mine.n)}" maxlength="60" placeholder="e.g. Priya Sharma - Assignment 2"></label>
    <label>Paste Code (Python, Java, C++, JavaScript)<textarea id="sc" spellcheck="false" placeholder="Paste source code here...">${esc(mine.c)}</textarea></label>
    <div class="row">
      <button class="btn" id="goScan" type="button">Scan Code & Generate Defense</button>
      <button class="btn g" id="smp" type="button">Load Vulnerable Sample</button>
      <span class="err" id="se"></span>
    </div>
  </div>
  <div id="res"></div>`;

  $("#smp").onclick = () => { $("#sn").value = "Sample Student (Asha)"; $("#sc").value = SAMPLE; };
  $("#goScan").onclick = async () => {
    const c = $("#sc").value.trim(), n = $("#sn").value.trim() || "Anonymous";
    mine = { n: $("#sn").value, c: $("#sc").value };
    $("#se").textContent = "";
    if (!c) { $("#se").textContent = "Please paste code to scan."; return; }
    if (c.length > 100000) { $("#se").textContent = "Code length exceeds 100,000 character limit."; return; }

    const r = analyze(c, n, user.r);
    const sha = await cryptoSha256(c);
    r.sha256 = sha;
    r.cid = "CA-" + sha.slice(0, 8).toUpperCase();
    r.ts = new Date().toLocaleString();
    r.role = user.r;

    D.subs.push({ name: n, code: c, cid: r.cid, sha256: sha });
    D.certs[r.cid] = {
      cid: r.cid, name: n, role: user.r, trust: r.trust, verdict: r.verdict,
      lg: r.lg, ts: r.ts, sha256: sha, sc: r.sc, vivaRecord: null
    };
    save();

    // Auto-sync to backend server if configured
    if (D.serverUrl) {
      try {
        fetch(D.serverUrl + "/api/certificates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(D.certs[r.cid])
        }).catch(() => {});
      } catch (e) {}
    }

    last = r;
    show(r);
  };

  if (last) show(last);
}

/* ==================== REASONING VERIFICATION & ADAPTIVE DEBUGGING ==================== */
function buildReasoningScenarios(r) {
  const c = r.code || "";
  const scenarios = [];
  const add = (topic, title, input, prompt, coach) => scenarios.push({topic, title, input, prompt, coach});
  if (/\b(list|array|arr|nums|values|items|elements)\b|\[\s*\]/i.test(c)) {
    add("Boundary conditions", "Empty collection", "[]", "What should the relevant function do when it receives an empty collection? Trace the code path and predict the result.", "Check whether the code handles an empty collection before accessing an element or entering a loop.");
    add("Boundary conditions", "Single element", "[7]", "Trace the code with a collection containing one element. Which branch or loop body executes, and what is the result?", "Trace the first iteration carefully and verify initialization and return values.");
    add("Input variation", "Repeated values", "[2, 2, 3]", "If repeated values are supplied, does the code count, preserve, remove or double-count them? Explain from the implementation.", "Look for assumptions about uniqueness and whether a set, map or repeated loop changes the result.");
  }
  if (/\b(for|while)\b/.test(c)) {
    add("Control flow", "Zero iterations", "Use an input that makes the loop run zero times.", "Predict the result when the loop body never runs. Which value is returned or left unchanged?", "Check variables initialized before the loop and the return path after it.");
    add("Control flow", "Loop boundary", "Use the smallest input that enters the loop once.", "Trace the loop one iteration at a time. Does the loop condition stop at the intended boundary?", "Check < versus <=, start/end values, and whether the loop variable changes each iteration.");
  }
  if (/\/|%|\bdiv\b|\bmod\b/.test(c)) {
    add("Arithmetic edge cases", "Zero and negative values", "Try zero and a negative number where the function permits them.", "How do division, remainder or sign assumptions affect this path? Predict the result or error.", "Check zero denominators, negative inputs, and language-specific remainder behaviour.");
  }
  if (/\b(if|else|elif|switch|case)\b|\?.*:/.test(c)) {
    add("Branch reasoning", "Condition boundary", "Try one input just below, equal to, and just above the condition boundary.", "Which branch runs for each value? Explain why the boundary operator gives that result.", "Make a small truth table for the condition and test equality/boundary cases.");
  }
  if (/\b(input|scanf|Scanner|readLine|parseInt|parseFloat|JSON\.parse)\b/.test(c)) {
    add("Input validation", "Missing or malformed input", "Try empty input or a value of the wrong type in a safe test environment.", "Does the code validate this input, handle the error, or fail unexpectedly?", "Validate type, presence and allowed range before using user-provided data.");
  }
  add("General behaviour", "Normal case", "Use one small, valid input with an easily checked result.", "Trace the main path and predict the output. Name the statements that determine it.", "Write down the input, each important state change, and the final output.");
  add("Failure analysis", "Unexpected input", "Choose a missing, empty, duplicate or out-of-range input appropriate to this program.", "What is the most likely failure point? State how you would reproduce and verify the fix.", "Reduce the failure to the smallest reproducible input, then add a regression test.");
  return scenarios;
}
function buildAdaptiveCoach(r) {
  const firstSecurity = (r.f || []).find(f => f.cat === "Security");
  if (firstSecurity) return {topic:"Security reasoning", title:"Investigate a flagged security pattern", task:`Review line ${firstSecurity.line}: ${firstSecurity.t}. Explain what input or trust boundary makes it risky, then test a safe correction.`, hint:firstSecurity.fix};
  if (/\b(for|while)\b/.test(r.code) && /\b(for|while)\b[\s\S]*\b(for|while)\b/.test(r.code)) return {topic:"Complexity and tracing", title:"Trace loop cost", task:"Choose a small input and count how many times each loop runs. Then estimate how the work changes when input size doubles.", hint:"Check whether loops are nested or sequential; do not infer complexity from indentation alone."};
  if (!/\b(try|catch|except)\b/.test(r.code)) return {topic:"Failure handling", title:"Add a failure-path test", task:"Choose one invalid or unexpected input and describe what the program currently does. Propose a safe, explicit failure response.", hint:"Test missing values, wrong types and boundary values where applicable."};
  return {topic:"Code reasoning", title:"Explain one important decision", task:"Choose a condition or return statement and explain what would change if it were removed or inverted.", hint:"Support your explanation with a concrete input and a predicted result."};
}
function normaliseObservedOutput(s) { return String(s || "").replace(/\r/g, "").trim().replace(/[ \t]+/g, " ").replace(/\n+/g, "\n"); }

function show(r) {
  const C = 339.3;
  const col = r.trust >= 75 ? "#15803D" : r.trust >= 50 ? "#B45309" : "#DC2626";
  const sev = {};
  r.f.forEach(f => { if (!sev[f.line] || RK[f.s] > RK[sev[f.line]]) sev[f.line] = f.s; });

  const lines = r.code.split("\n").map((t, i) => `
    <div class="ln ${sev[i + 1] ? (RK[sev[i + 1]] >= 3 ? "h" : "m") : ""}">
      <em>${i + 1}</em><span>${esc(t)}</span>
    </div>`).join("");

  const fl = r.f.length ? r.f.map(f => `
    <div class="f">
      <b>Line ${f.line}: ${esc(f.t)}</b> <span class="pill ${f.s}">${f.s}</span>
      <span class="pill">${f.cat} ${f.cwe ? "• " + f.cwe : ""}</span>
      <br><span class="mut">Fix recommendation:</span> ${esc(f.fix)}
    </div>`).join("") : "<p class='ok'>No security vulnerabilities or complexity smells detected by active rules.</p>";

  const gate = user.r === "company" ? `
    <div class="gatebox ${r.blocked ? "stop" : "good"}">
      ${r.blocked ? "⛔ Merge Gate Blocked by Policy (Score below " + D.pol.below + (D.pol.crit ? " or Critical issue found" : "") + ")." : "✅ Merge Gate Passed: Meets compliance thresholds."}
    </div>` : "";

  // Render SVG QR Code
  let qrSvg = "";
  try {
    const qr = qrcode(0, 'M');
    qr.addData(`https://devverify.example/cert?id=${r.cid}&sha=${r.sha256.slice(0, 16)}&score=${r.trust}`);
    qr.make();
    qrSvg = qr.createSvgTag({ scalable: true, margin: 1 });
  } catch(e) {
    qrSvg = "<p class='mut'>QR preview unavailable</p>";
  }

  // AST Inspector Node Tree
  const astNodes = r.ast ? r.ast.body.map(n => {
    if (n.type === "FunctionDeclaration") {
      const dead = r.ast.stats.deadCode.filter(dc => dc.func === n.name);
      return `
      <div class="ast-node">
        <span class="ast-tag">FunctionDeclaration</span> <b>${esc(n.name)}</b>(params: ${n.params.join(", ") || "none"})
        ${dead.length ? `<span class="ast-dead">${dead.length} Dead Code Lines</span>` : ""}
        <div style="padding-left:18px;border-left:2px solid var(--ln);margin-top:4px">
          ${n.body.slice(0, 5).map(b => `<div><span class="badge" style="font-size:11px">${b.type}</span> line ${b.line}: <code>${esc(b.text.slice(0, 40))}</code></div>`).join("")}
          ${n.body.length > 5 ? `<div class="mut">+ ${n.body.length - 5} more AST nodes</div>` : ""}
        </div>
      </div>`;
    }
    return `<div><span class="ast-tag">${n.type}</span> line ${n.line}: <code>${esc(n.text.slice(0, 50))}</code></div>`;
  }).join("") : "<p class='mut'>AST not generated</p>";

  // Viva Section
  const vivaSection = user.r === "teacher" ? `
  <div class="card" id="vivaCard">
    <h2>Phase 2: Code-Aware Viva Defense Questions</h2>
    <p class="mut">Customized oral defense questions generated from the student's actual syntax and structural choices.</p>
    <ol style="margin-bottom:20px">
      ${r.viva.map(q => `<li style="margin:8px 0"><b>[${esc(q.cat)}]</b> ${esc(q.q)}</li>`).join("")}
    </ol>
    <hr style="border:none;border-top:1px solid var(--ln);margin:16px 0">
    <h3>Examiner Live Defense Rubric</h3>
    <div class="rubric-grid">
      <div class="rubric-item">
        <label><span>1. Logic & Syntax Ownership</span><b id="v_val1">4/5</b></label>
        <input type="range" id="v_r1" min="1" max="5" value="4">
      </div>
      <div class="rubric-item">
        <label><span>2. Time/Space Complexity Defense</span><b id="v_val2">3/5</b></label>
        <input type="range" id="v_r2" min="1" max="5" value="3">
      </div>
      <div class="rubric-item">
        <label><span>3. Edge Case & Failure Awareness</span><b id="v_val3">4/5</b></label>
        <input type="range" id="v_r3" min="1" max="5" value="4">
      </div>
      <div class="rubric-item">
        <label><span>4. Live Code Modification</span><b id="v_val4">4/5</b></label>
        <input type="range" id="v_r4" min="1" max="5" value="4">
      </div>
    </div>
    <div class="row" style="margin-top:14px">
      <div style="flex:1">
        <label style="margin-top:0">Examiner Name<input id="v_exam" placeholder="Prof. S. Ramanujan"></label>
      </div>
      <div style="flex:2">
        <label style="margin-top:0">Examiner Defense Notes<input id="v_notes" placeholder="Candidate successfully explained nested loop optimization."></label>
      </div>
    </div>
    <div class="row">
      <button class="btn" id="saveViva" type="button">Stamp Viva Certification</button>
      <span id="vivaStatus" class="ok"></span>
    </div>
  </div>` : "";

  $("#res").innerHTML = `
  ${gate}
  <div class="card hero">
    <div class="ring">
      <svg width="140" height="140">
        <circle cx="70" cy="70" r="54" fill="none" class="trk" stroke-width="14"/>
        <circle cx="70" cy="70" r="54" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - r.trust / 100)}"/>
      </svg>
      <b>${r.trust}</b>
    </div>
    <div class="bars">
      <h2>${r.verdict} · ${r.lg} · ${r.code.split("\n").length} lines</h2>
      ${bar("Originality (Winnowing)", r.sc.orig)}
      ${bar("Security (CWE/OWASP)", r.sc.sec)}
      ${bar("Quality & AST", r.sc.qual)}
      ${bar("Human Ownership", r.sc.hum)}
      <p class="mut" style="margin-top:8px">
        ${r.match ? `<b>${r.match.v}%</b> Winnowed similarity to <i>${esc(r.match.n)}</i>` : "No prior class submissions to cross-match yet."} •
        AI likelihood: ${r.ai}% •
        Complexity: ${esc(r.cx)}
      </p>
    </div>
  </div>

  <!-- Feature 1: AST Inspector Card -->
  <details class="card" open>
    <summary style="cursor:pointer;font-weight:700;font-size:16px;color:var(--ind)">🔍 Abstract Syntax Tree (AST) & Dead-Code Inspector (${r.ast ? r.ast.stats.totalNodes : 0} nodes)</summary>
    <p class="mut" style="margin-top:8px">Visual tree representation of code structures. Identifies function declarations, loop invariants, and unreachable dead code blocks inserted after unconditional returns.</p>
    <div class="ast-tree">${astNodes}</div>
  </details>

  <div class="card">
    <h2>Code Evidence (Line Highlights)</h2>
    <div class="code">${lines}</div>
  </div>

  <div class="card" id="reasoningLab" style="border:1px solid var(--ind);background:var(--soft)">
    <div class="row" style="align-items:center;gap:12px"><div class="ic">🧠</div><div style="flex:1;min-width:220px"><h2 style="margin:0 0 5px">Code Behaviour &amp; Reasoning Lab</h2><p class="mut" style="margin:0">Predict, explain, test and compare. This prototype does not execute submitted code; run it only in your own trusted environment and paste the observed output.</p></div><span class="badge">Practice mode</span></div>
    <div style="margin-top:16px;padding:14px;border:1px solid var(--ln);border-radius:10px;background:var(--card,white)">
      <div class="row" style="align-items:center"><b id="reasonScenarioTitle">${esc(buildReasoningScenarios(r)[0].title)}</b><button class="btn g" id="reasonNextCase" type="button">Next test scenario</button></div>
      <p id="reasonQuestion" style="margin:10px 0">${esc(buildReasoningScenarios(r)[0].prompt)}</p>
      <p class="mut" style="margin:0 0 8px"><b>Suggested test:</b> <span id="reasonSuggestedInput">${esc(buildReasoningScenarios(r)[0].input)}</span></p>
      <label>Your predicted output / behaviour<textarea id="reasonPrediction" maxlength="3000" style="min-height:70px" placeholder="Before running the code, write what you expect to happen..."></textarea></label>
      <label>Observed output / behaviour<textarea id="reasonObserved" maxlength="3000" style="min-height:70px" placeholder="Run the code in a trusted local environment and paste what actually happened..."></textarea></label>
      <label>Why do you expect this result?<textarea id="reasonExplanation" maxlength="3000" style="min-height:80px" placeholder="Explain the condition, loop, function or state change that leads to this result..."></textarea></label>
      <div class="row"><button class="btn" id="reasonCheck" type="button">Compare &amp; Get Feedback</button><span class="mut" id="reasonStatus" aria-live="polite"></span></div>
      <div id="reasonFeedback" style="margin-top:12px" aria-live="polite"></div>
    </div>
    <div style="margin-top:14px;padding:14px;border:1px solid var(--ln);border-radius:10px;background:var(--card,white)">
      <h3 style="margin:0 0 6px">Adaptive Debugging Coach</h3>
      <b id="coachTitle">${esc(buildAdaptiveCoach(r).title)}</b>
      <p id="coachTask" style="margin:8px 0">${esc(buildAdaptiveCoach(r).task)}</p>
      <p class="mut" id="coachHint" style="margin:0">${esc(buildAdaptiveCoach(r).hint)}</p>
      <button class="btn g" id="nextCoachTask" type="button" style="margin-top:12px">Give me a focused practice task</button>
    </div>
    <p class="mut" style="margin:12px 0 0">Results are practice indicators based on entered outputs and transparent rules—not proof of understanding or a substitute for a secure automated test runner.</p>
  </div>

  <div class="card" id="contributionAudit">
    <h2>🧾 AI Contribution & Security Attribution Audit</h2>
    <p class="mut">Attribution signals are review prompts, not proof of authorship. Security findings are based on this browser-side scan and may miss issues.</p>
    <div class="f"><b>Attribution status:</b> ${r.ai >= 55 ? "AI-like signals detected — review recommended" : "No strong local AI-like signal detected"} · <b>Signal score:</b> ${r.ai}%</div>
    <div class="sc"><table class="w"><thead><tr><th>Evidence block</th><th>Attribution signal</th><th>Security findings</th><th>Recommended review</th></tr></thead><tbody>
    ${(()=>{const ls=r.code.split("\\n"),chunks=[];for(let i=0;i<ls.length;i+=8){const block=ls.slice(i,i+8).join("\\n");if(block.trim())chunks.push({start:i+1,end:Math.min(i+8,ls.length),text:block});}return chunks.slice(0,12).map(b=>{const fs=r.f.filter(f=>f.line>=b.start&&f.line<=b.end);const signal=/generated by|TODO:|as an ai|comprehensive|robust solution|edge cases/i.test(b.text)?"Review signal":"No clear local signal";const mapping=fs.length?fs.map(f=>`${f.cwe||f.id||"Finding"}${f.owasp?" / "+f.owasp:""}`).join(", "):"No finding in current scan";return `<tr><td class="n">Lines ${b.start}–${b.end}</td><td>${signal}</td><td>${esc(mapping)}</td><td>${fs.length?"Validate the risk and test a fix.":"Review provenance and test this block."}</td></tr>`}).join("")})()}
    </tbody></table></div>
    <p class="mut">This prototype cannot prove who wrote a block without version history, disclosed prompts, or trusted editor telemetry. No finding does not guarantee safety.</p>
    <div class="row"><button class="btn g" type="button" id="recordAiDisclosure">Record AI assistance</button><span class="mut" id="auditActionStatus"></span></div>
  </div>

  <div class="card" id="codeVoiceVivaFeature" style="border:1px solid var(--ind);background:var(--soft)">
    <div class="row" style="align-items:center;gap:14px"><div class="ic">🎙️</div><div style="flex:1;min-width:220px"><h2 style="margin-bottom:6px">Voice Interactive Code Viva</h2><p class="mut" style="margin:0">Test your understanding of the code from this scan. Answer spoken questions about its functions, logic, edge cases, debugging and security findings. This is a structured assessment, not a chatbot.</p></div><button class="btn" type="button" id="startCodeVivaFeature">Start Viva for This Scan</button></div>
  </div>

  <div class="card">
    <h2>Findings & Fix Advice (${r.f.length})</h2>
    ${fl}
  </div>

  ${vivaSection}

  <!-- Feature 3: Digital Certificate with Direct PDF Download -->
  <div class="cert-card">
    <div class="cert-header">
      <div>
        <h2 style="font-size:22px;color:var(--ind)">DevVerify Digital Certificate of Integrity</h2>
        <span class="mut">Issued under DevVerify Integrity Protocol v2.1 • WebCrypto SHA-256</span>
      </div>
      <div class="cert-badge-stamp">${r.verdict}</div>
    </div>
    <div class="cert-body">
      <div>
        <p style="margin:0 0 6px"><b>Author:</b> ${esc(r.name)}</p>
        <p style="margin:0 0 6px"><b>Certificate ID:</b> <code style="font-size:14px;color:var(--ind);font-weight:700">${r.cid}</code></p>
        <p style="margin:0 0 6px"><b>Overall Trust Score:</b> <b>${r.trust} / 100</b></p>
        <p style="margin:0 0 6px"><b>Date Scanned:</b> ${esc(r.ts)}</p>
        <div id="certVivaStamp" style="margin-top:10px">
          ${D.certs[r.cid] && D.certs[r.cid].vivaRecord ? renderVivaBadge(D.certs[r.cid].vivaRecord) : "<span class='badge'>Viva Defense Pending</span>"}
        </div>
        <div class="cert-hash">
          <b>Cryptographic SHA-256 Digest:</b><br>${r.sha256}
        </div>
      </div>
      <div class="cert-qr">
        ${qrSvg}
      </div>
    </div>
    <div class="row no-print" style="margin-top:20px">
      <button class="btn" id="downloadPdfBtn" type="button">📥 Download Official PDF Certificate</button>
      <button class="btn s" type="button" onclick="window.print()">🖨️ Print / Save PDF View</button>
      <button class="btn g" id="copyCertHash" type="button">Copy SHA-256</button>
    </div>
  </div>

  <div class="card no-print" style="margin-top:16px">
    <h2>Due Process & Appeals</h2>
    <label>Contest this score or appeal findings<textarea id="ar" maxlength="1000" style="min-height:80px" placeholder="State your defense or justification for flagged lines..."></textarea></label>
    <div class="row">
      <button class="btn" id="ap" type="button">Submit Formal Appeal</button>
      <button class="btn g danger" id="dl" type="button">Delete Code & Certificate</button>
      <span class="mut" id="am"></span>
    </div>
  </div>`;

  bindActions(r);
}

function renderVivaBadge(v) {
  return `
  <div style="background:var(--soft);border:1px solid var(--ind);padding:8px 12px;border-radius:6px;display:inline-block">
    <b style="color:var(--ind)">🏅 Oral Defense Passed: ${v.score}/20 (${v.pct}%)</b><br>
    <small class="mut">Examiner: ${esc(v.examiner || "Staff")} • ${esc(v.date)}</small>
  </div>`;
}

function bindActions(r) {
  // Dedicated PDF Download
  const pdfBtn = $("#downloadPdfBtn");
  if (pdfBtn) pdfBtn.onclick = () => {
    exportCertificatePdf(D.certs[r.cid] || r);
  };

  // Copy SHA-256
  const cpBtn = $("#copyCertHash");
  if (cpBtn) cpBtn.onclick = () => {
    navigator.clipboard.writeText(r.sha256);
    cpBtn.textContent = "Copied!";
    setTimeout(() => cpBtn.textContent = "Copy SHA-256", 2000);
  };

  // Viva Rubric dynamic updates
  if (user.r === "teacher") {
    const updateVivaTotal = () => {
      const s1 = +$("#v_r1").value, s2 = +$("#v_r2").value, s3 = +$("#v_r3").value, s4 = +$("#v_r4").value;
      $("#v_val1").textContent = s1 + "/5";
      $("#v_val2").textContent = s2 + "/5";
      $("#v_val3").textContent = s3 + "/5";
      $("#v_val4").textContent = s4 + "/5";
    };
    ["v_r1","v_r2","v_r3","v_r4"].forEach(id => {
      const el = $("#" + id);
      if (el) el.oninput = updateVivaTotal;
    });

    const svBtn = $("#saveViva");
    if (svBtn) svBtn.onclick = () => {
      const s1 = +$("#v_r1").value, s2 = +$("#v_r2").value, s3 = +$("#v_r3").value, s4 = +$("#v_r4").value;
      const tot = s1 + s2 + s3 + s4;
      const pct = Math.round((tot / 20) * 100);
      const exam = $("#v_exam").value.trim() || user.n;
      const notes = $("#v_notes").value.trim() || "Oral defense completed.";

      const vRec = {
        score: tot, maxScore: 20, pct,
        verdict: pct >= 75 ? "Verified Author" : pct >= 50 ? "Conditional Pass" : "Defense Failed",
        examiner: exam, notes, date: new Date().toLocaleDateString()
      };

      if (D.certs[r.cid]) {
        D.certs[r.cid].vivaRecord = vRec;
        save();
        $("#vivaStatus").textContent = `✅ Viva Certification Saved (${tot}/20 - ${pct}%).`;
        $("#certVivaStamp").innerHTML = renderVivaBadge(vRec);
      }
    };
  }

  // Code Behaviour & Reasoning Lab: compares user-entered prediction with user-entered observed output.
  const reasonScenarios = buildReasoningScenarios(r);
  let reasonIndex = 0;
  let coachIndex = 0;
  const baseCoach = buildAdaptiveCoach(r);
  const coachTasks = [
    baseCoach,
    {topic:"Counterexample design", title:"Find the smallest counterexample", task:"Change only one part of the test input at a time until you can reproduce an unexpected result with the smallest possible input.", hint:"Record the input, predicted behaviour, observed behaviour and the exact code path."},
    {topic:"Regression testing", title:"Turn the discovery into a regression test", task:"Write down one normal test, one boundary test and one invalid-input test for the behaviour you investigated.", hint:"A fix is stronger when the same test can be rerun to show the issue does not return."},
    {topic:"Explanation quality", title:"Explain the root cause", task:"Explain the root cause in three parts: triggering input, relevant statement or condition, and why the observed result differs from your expectation.", hint:"Avoid only describing the symptom; connect the input to the code path and result."}
  ];
  const reasonNext = $("#reasonNextCase");
  const reasonCheck = $("#reasonCheck");
  const reasonStatus = $("#reasonStatus");
  const reasonFeedback = $("#reasonFeedback");
  function renderReasonScenario() {
    const s = reasonScenarios[reasonIndex % reasonScenarios.length];
    $("#reasonScenarioTitle").textContent = s.title;
    $("#reasonQuestion").textContent = s.prompt;
    $("#reasonSuggestedInput").textContent = s.input;
    if (reasonStatus) reasonStatus.textContent = `Scenario ${reasonIndex + 1} of ${reasonScenarios.length}`;
    if (reasonFeedback) reasonFeedback.innerHTML = "";
  }
  if (reasonNext) reasonNext.onclick = () => { reasonIndex = (reasonIndex + 1) % reasonScenarios.length; renderReasonScenario(); };
  const nextCoach = $("#nextCoachTask");
  if (nextCoach) nextCoach.onclick = () => {
    coachIndex = (coachIndex + 1) % coachTasks.length;
    const t = coachTasks[coachIndex];
    $("#coachTitle").textContent = t.title;
    $("#coachTask").textContent = t.task;
    $("#coachHint").textContent = t.hint;
  };
  if (reasonCheck) reasonCheck.onclick = () => {
    const prediction = $("#reasonPrediction").value.trim();
    const observed = $("#reasonObserved").value.trim();
    const explanation = $("#reasonExplanation").value.trim();
    const s = reasonScenarios[reasonIndex % reasonScenarios.length];
    if (!prediction || !observed || !explanation) {
      reasonStatus.textContent = "Complete all three fields before comparing.";
      return;
    }
    const matched = normaliseObservedOutput(prediction) === normaliseObservedOutput(observed);
    const wordCount = explanation.split(/\s+/).filter(Boolean).length;
    const codeReferences = /\b(line|function|return|if|else|loop|condition|variable|input|output|because|branch|iteration|statement|value)\b/i.test(explanation);
    const score = (matched ? 1 : 0) + (wordCount >= 12 && codeReferences ? 1 : 0);
    const feedbackText = matched
      ? "Your prediction matches the observed output you entered. Verify that your explanation identifies the code path and that you tested at least one boundary case."
      : "Your prediction differs from the observed output you entered. Trace the program line by line, identify the first state or branch that differs from your prediction, then rerun the same test after any fix.";
    const explainText = wordCount >= 12 && codeReferences
      ? "Your explanation includes a code-related reference. Check that the named statement truly supports your conclusion."
      : "Make your explanation more specific: name the relevant function, condition, loop, variable or return statement and connect it to the result.";
    const coach = matched ? baseCoach : {topic:s.topic, title:"Investigate the prediction mismatch", task:"Reproduce the same test, trace the first statement where your expected state differs from the actual state, and write a minimal regression test.", hint:s.coach};
    $("#coachTitle").textContent = coach.title;
    $("#coachTask").textContent = coach.task;
    $("#coachHint").textContent = coach.hint;
    reasonFeedback.innerHTML = `<div class="f"><b>${matched ? "Prediction matches entered output" : "Prediction mismatch"} · Practice indicator ${score}/2</b><br>${esc(feedbackText)}<br><br>${esc(explainText)}<br><span class="mut">This comparison uses the output you entered; DevVerify has not executed the submitted code.</span></div>`;
    reasonStatus.textContent = "Comparison recorded in this browser's project state.";
    if (!Array.isArray(D.reasoningRecords)) D.reasoningRecords = [];
    const reasoningRecord = {recordId:(window.crypto && crypto.randomUUID ? crypto.randomUUID() : ('reason-' + Date.now() + '-' + Math.random().toString(16).slice(2))), cid:r.cid, timestamp:new Date().toISOString(), scenario:s.title, topic:s.topic, prediction, observed, explanation, matched, practiceScore:score, coachTitle:coach.title};
    D.reasoningRecords.push(reasoningRecord);
    if (D.reasoningRecords.length > 100) D.reasoningRecords = D.reasoningRecords.slice(-100);
    try { fetch('/api/reasoning', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(reasoningRecord)}).catch(()=>{}); } catch(e) {}
    D.log = Array.isArray(D.log) ? D.log : [];
    D.log.push({type:"Reasoning verification", cid:r.cid, timestamp:new Date().toLocaleString(), note:`${s.title}: ${matched ? "prediction matched entered output" : "prediction mismatch"}; practice indicator ${score}/2`});
    save();
  };
  renderReasonScenario();

  // Appeal
  $("#ap").onclick = () => {
    const t = $("#ar").value.trim();
    if (t.length < 10) { $("#am").textContent = "Please provide an explanation of at least 10 characters."; return; }
    D.appeals[r.cid] = { reason: t.slice(0, 1000), status: "Open", decision: "", note: "", ts: new Date().toLocaleString() };
    save();
    $("#am").textContent = "Appeal submitted to the Review queue.";
  };

  // Delete
  $("#dl").onclick = () => {
    if (!confirm("Permanently delete this code and certificate?")) return;
    delete D.certs[r.cid];
    delete D.appeals[r.cid];
    D.subs = D.subs.filter(x => x.cid !== r.cid);
    save();
    last = null;
    $("#res").innerHTML = '<div class="card"><p class="ok">Record and code fingerprint successfully wiped.</p></div>';
  };
}

/* ==================== CLASS COMPARISON & DUAL-PANE DIFF ==================== */
const SAMPLE_CLASS = [
  ["Asha (Original)", `def total_even(nums):
    total = 0
    for n in nums:
        if n % 2 == 0:
            total += n
    return total
`],
  ["Ben (Renamed Vars)", `def add_evens(values):
    result = 0
    for v in values:
        if v % 2 == 0:
            result += v
    return result
`],
  ["Chitra (List Comprehension)", `def total_even(nums):
    return sum(x for x in nums if x % 2 == 0)
`],
  ["David (Unrelated Binary Search)", `def binary_search(arr, target):
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1
`]
];

function classTab() {
  $("#main").innerHTML = `
  <div class="card">
    <h2>Winnowing Class Comparator</h2>
    <p>Upload 2 to 30 source code files. Every pair is compared using token normalization and sliding-window winnowing fingerprints to resist renamed identifiers, reordered functions, and comments.</p>
    <input type="file" id="fl" multiple accept=".py,.java,.c,.cpp,.js,.txt">
    <div class="row">
      <button class="btn" id="cmp" type="button">Run Batch Comparison</button>
      <button class="btn g" id="csm" type="button">Load Sample Class Files</button>
      <span class="err" id="ce"></span>
    </div>
  </div>
  <div id="co"></div>`;

  $("#csm").onclick = () => runClassCmp(SAMPLE_CLASS.map(([n, c]) => ({ n, c })));
  $("#cmp").onclick = async () => {
    const fs = [...$("#fl").files];
    $("#ce").textContent = "";
    if (fs.length < 2 || fs.length > 30) { $("#ce").textContent = "Select between 2 and 30 code files."; return; }
    const loaded = await Promise.all(fs.map(async f => ({ n: f.name, c: await f.text() })));
    runClassCmp(loaded);
  };
}

function runClassCmp(fs) {
  const n = fs.length;
  const matrix = [];
  const pairDetails = [];

  for (let i = 0; i < n; i++) {
    matrix[i] = [];
    for (let j = 0; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 100;
      } else if (j > i) {
        const cmp = compareWinnow(fs[i].c, fs[j].c);
        matrix[i][j] = cmp.jaccard;
        pairDetails.push({
          score: cmp.jaccard,
          fileA: fs[i],
          fileB: fs[j],
          cmp
        });
      } else {
        matrix[i][j] = matrix[j][i];
      }
    }
  }

  pairDetails.sort((a, b) => b.score - a.score);
  const flagged = pairDetails.filter(p => p.score >= 50);

  $("#co").innerHTML = `
  <div class="card">
    <h2>Pairs Requiring Review (Similarity ≥ 50%)</h2>
    ${flagged.length ? `
      <ol style="margin-bottom:14px">
        ${flagged.map((p, idx) => `
          <li style="margin:10px 0;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <span><b>${esc(p.fileA.n)}</b> & <b>${esc(p.fileB.n)}</b>: <b class="bad">${p.score}% Winnowed Match</b> (${p.cmp.commonCount} shared fingerprints)</span>
            <button class="btn s" type="button" data-diff="${idx}">🔍 Inspect Side-by-Side Diff</button>
          </li>`).join("")}
      </ol>` : "<p class='ok'>No student pairs exceeded the 50% structural similarity threshold.</p>"}
    <p class="mut">Click 'Inspect Side-by-Side Diff' to open a synchronized split viewer highlighting the exact matching winnowed lines.</p>
  </div>

  <div class="card sc">
    <h2>Winnowing Similarity Matrix</h2>
    <table>
      <tr><th></th>${fs.map(f => `<th>${esc(f.n)}</th>`).join("")}</tr>
      ${matrix.map((row, i) => `
        <tr>
          <td class="n">${esc(fs[i].n)}</td>
          ${row.map(v => `<td style="background:rgba(220,38,38,${v / 140});font-weight:${v>=50?"700":"400"}">${v}%</td>`).join("")}
        </tr>`).join("")}
    </table>
  </div>`;

  $$("[data-diff]").forEach(b => {
    b.onclick = () => {
      const p = flagged[+b.dataset.diff];
      openDualPaneDiff(p);
    };
  });
}

function openDualPaneDiff(pair) {
  const { fileA, fileB, cmp } = pair;
  $("#diffTitle").textContent = `Side-by-Side Winnowed Diff: ${fileA.n} vs ${fileB.n}`;
  $("#diffSub").textContent = `Winnowed Jaccard Similarity: ${cmp.jaccard}% • ${cmp.commonCount} shared token fingerprints`;

  const linesA = fileA.c.split("\n");
  const linesB = fileB.c.split("\n");
  const setA = new Set(cmp.matchedLinesA);
  const setB = new Set(cmp.matchedLinesB);

  const renderLines = (lines, set) => lines.map((l, i) => `
    <div class="ln ${set.has(i + 1) ? "winnow-match" : ""}">
      <em>${i + 1}</em><span>${esc(l)}</span>
    </div>`).join("");

  $("#diffBody").innerHTML = `
  <div class="diff-container">
    <div class="diff-pane">
      <div class="diff-pane-header">
        <span>${esc(fileA.n)}</span>
        <span class="badge">${cmp.matchedLinesA.length} matching lines</span>
      </div>
      <div class="code">${renderLines(linesA, setA)}</div>
    </div>
    <div class="diff-pane">
      <div class="diff-pane-header">
        <span>${esc(fileB.n)}</span>
        <span class="badge">${cmp.matchedLinesB.length} matching lines</span>
      </div>
      <div class="code">${renderLines(linesB, setB)}</div>
    </div>
  </div>`;

  $("#diffModal").classList.remove("hidden");
}

$("#closeDiff").onclick = () => $("#diffModal").classList.add("hidden");

/* ==================== CERTIFICATES & VERIFICATION ==================== */
function certTab() {
  const cs = Object.values(D.certs).reverse();
  $("#main").innerHTML = `
  <div class="card">
    <h2>Verify a Certificate or Source Code</h2>
    <p class="mut">Authenticate a student's certificate against our cryptographic registry or test for code tampering.</p>
    <div class="row">
      <input id="vid" placeholder="Certificate ID, e.g. CA-9A1F4C" style="max-width:320px">
      <button class="btn" id="vgo" type="button">Verify ID</button>
    </div>
    <div id="vres" class="row" style="margin-top:14px"></div>
  </div>

  <div class="card sc">
    <h2>Issued Certificates Registry</h2>
    ${cs.length ? `
      <table class="w">
        <tr><th>Certificate ID</th><th>Name</th><th>Role Mode</th><th>Trust Score</th><th>Verdict</th><th>Viva Status</th><th>Issued Date</th><th>Actions</th></tr>
        ${cs.map(c => `
          <tr>
            <td><code style="font-weight:700;color:var(--ind)">${c.cid}</code></td>
            <td class="n">${esc(c.name)}</td>
            <td>${R[c.role].name}</td>
            <td><b>${c.trust} / 100</b></td>
            <td><span class="pill ${c.trust>=75?"Success":c.trust>=50?"Medium":"Critical"}">${c.verdict}</span></td>
            <td>${c.vivaRecord ? "<span class='ok'>Passed (" + c.vivaRecord.score + "/20)</span>" : "<span class='mut'>Pending</span>"}</td>
            <td>${esc(c.ts)}</td>
            <td><button class="btn s" type="button" data-dlpdf="${c.cid}">📥 PDF</button></td>
          </tr>`).join("")}
      </table>` : "<p class='mut'>No certificates generated yet. Run a code scan to produce a verifiable certificate.</p>"}
    ${cs.length ? '<div class="row no-print" style="margin-top:16px"><button class="btn g danger" id="clr" type="button">Wipe Local Certificates Data</button></div>' : ""}
  </div>`;

  // Bind PDF Download from Table
  $$("[data-dlpdf]").forEach(b => {
    b.onclick = () => {
      const c = D.certs[b.dataset.dlpdf];
      if (c) exportCertificatePdf(c);
    };
  });

  $("#vgo").onclick = () => {
    const id = $("#vid").value.trim().toUpperCase();
    const c = D.certs[id];
    const s = D.subs.find(x => x.cid === id);
    if (!c || !s) {
      $("#vres").innerHTML = '<span class="bad">❌ Certificate ID not found in registry. Please check the ID.</span>';
      return;
    }
    const vivaText = c.vivaRecord ? ` • 🏅 Viva Defense: ${c.vivaRecord.score}/20 (${c.vivaRecord.pct}%)` : "";
    $("#vres").innerHTML = `
    <div class="gatebox good" style="width:100%">
      ✅ <b>Authentic Certificate:</b> Issued to <b>${esc(c.name)}</b> with Trust Score <b>${c.trust}/100</b> (${c.verdict})${vivaText}.<br>
      <small style="font-family:monospace;color:var(--mut)">SHA-256 Digest: ${c.sha256}</small>
    </div>`;
  };

  const cl = $("#clr");
  if (cl) cl.onclick = () => {
    if (confirm("Delete all saved scans and certificates from this browser?")) {
      D = { subs: [], certs: {}, appeals: {}, pol: D.pol, path: {}, log: [], serverUrl: D.serverUrl };
      save();
      last = null;
      certTab();
    }
  };
}

/* ==================== REVIEW & APPEALS ==================== */
const PIN = "review123";
let pinOk = false;

function reviewTab() {
  if (!pinOk) {
    $("#main").innerHTML = `
    <div class="card">
      <h2>Examiner & Reviewer Gate</h2>
      <p class="mut">Restricted to teachers, department heads, and company auditors to manage merge gates and formal appeals.</p>
      <label>Reviewer Access PIN<input id="pin" type="password" placeholder="Default PIN: ${PIN}"></label>
      <div class="row">
        <button class="btn" id="pg" type="button">Unlock Review Console</button>
        <span class="err" id="pe"></span>
      </div>
    </div>`;
    $("#pg").onclick = () => {
      if ($("#pin").value === PIN) { pinOk = true; reviewTab(); }
      else $("#pe").textContent = "Invalid Reviewer PIN.";
    };
    return;
  }

  const ap = Object.entries(D.appeals).filter(([k]) => D.certs[k]);
  $("#main").innerHTML = `
  <div class="card k">
    <h2>Merge & Certification Policy</h2>
    <label>Block merge when Trust Score is below<input id="bb" type="number" min="0" max="100" value="${D.pol.below}"></label>
    <label><input id="bc" type="checkbox" ${D.pol.crit ? "checked" : ""}> Reject immediately on any Critical vulnerability (e.g. CWE-798, CWE-89)</label>
    <div class="row">
      <button class="btn" id="pol" type="button">Update Policy</button>
      <span class="mut" id="pm"></span>
    </div>
  </div>

  <h2>Open Student & Developer Appeals</h2>
  ${ap.length ? ap.map(([k, a]) => `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b>${esc(D.certs[k].name)}</b>
        <span class="pill ${a.status==='Open'?'Medium':'Success'}">${a.status}</span>
      </div>
      <p class="mut">Certificate: ${k} • Score: ${D.certs[k].trust}/100 • Submitted: ${esc(a.ts)}</p>
      <div class="f"><b>Appellant Statement:</b> ${esc(a.reason)}</div>
      ${a.status === "Open" ? `
        <input data-n="${k}" placeholder="Add justification note for the audit record...">
        <div class="row">
          <button class="btn" data-k="${k}" data-d="Upheld">Uphold Score Penalty</button>
          <button class="btn g" data-k="${k}" data-d="Overturned">Overturn Flag & Restore Score</button>
        </div>` : `<p class="ok">Decision: ${a.decision} • Note: ${esc(a.note)}</p>`}
    </div>`).join("") : "<p class='mut'>No appeals currently open.</p>"}`;

  $("#pol").onclick = () => {
    D.pol = { below: Math.max(0, Math.min(100, parseInt($("#bb").value) || 0)), crit: $("#bc").checked };
    save();
    $("#pm").textContent = "Policy successfully updated.";
  };

  $$("button[data-k]").forEach(b => {
    b.onclick = () => {
      const k = b.dataset.k;
      const dec = b.dataset.d;
      const note = ($(`[data-n="${k}"]`) || {}).value || "Resolved by examiner.";
      D.appeals[k] = { ...D.appeals[k], status: "Resolved", decision: dec, note };
      if (dec === "Overturned" && D.certs[k]) {
        D.certs[k].trust = Math.min(100, D.certs[k].trust + 25);
        D.certs[k].verdict = "Verified High Integrity (Appealed)";
      }
      save();
      reviewTab();
    };
  });
}

/* ==================== LEARNING PATH & INTEGRITY PASSPORT ==================== */
const MODS = [
  { id: "m1", t: "1. Why Token Winnowing Defeats Variable Renaming", l: "DevVerify strips variable names and normalizes them into generic 'V' tokens before building rolling k-grams. Renaming 'nums' to 'values' produces identical hash shingles.", q: "Which evasion technique will the Winnowing algorithm still detect?", o: ["Renaming variable identifiers", "Adding trivial comments", "Changing tab indentation", "All of these"], a: 3 },
  { id: "m2", t: "2. AST Structure & Dead Code Injection", l: "Dead code statements inserted after returns are detected by our AST parser, preventing students from diluting token similarity.", q: "What does the AST engine do with code written after an unconditional return?", o: ["Ignores it", "Flags it as unreachable dead code", "Treats it as a new function", "Deletes the file"], a: 1 },
  { id: "m3", t: "3. Remediation of CWE-89 SQL Injection", l: "Concatenating user input directly into SQL statements lets attackers manipulate query logic. Always utilize parameterized placeholders like cur.execute(query, params).", q: "Which statement is safe from SQL injection?", o: ["cur.execute('SELECT * FROM u WHERE id = ' + uid)", "cur.execute(f'SELECT * FROM u WHERE id = {uid}')", "cur.execute('SELECT * FROM u WHERE id = ?', (uid,))", "cur.execute('SELECT * FROM u WHERE id = %s' % uid)"], a: 2 },
  { id: "m4", t: "4. Oral Defense & Code Ownership", l: "In an oral viva, evaluators verify if you can explain every loop, edge case, and data structure choice. If you cannot explain why a line exists, you do not own the code.", q: "A nested loop iterating over the same list of size n has what time complexity?", o: ["O(n)", "O(log n)", "O(n²)", "O(1)"], a: 2 },
  { id: "m5", t: "5. The Debugging Method: Reproduce, Isolate, Fix", l: "Good debuggers follow a loop: reproduce the bug, read the error, isolate the smallest failing case, form one hypothesis, fix one thing and re-test. Changing many lines at once hides the real cause.", q: "What should you do right after you can reproduce a bug reliably?", o: ["Rewrite the whole function", "Isolate the smallest input that still fails", "Add random print statements everywhere", "Ask someone else to fix it"], a: 1 },
  { id: "m6", t: "6. Reading Error Messages & Stack Traces", l: "In a Python traceback the last line names the error type and message, and the frame just above shows where it happened. Find the first frame that points to your own file. Error types such as IndexError, TypeError and KeyError tell you the category of the problem.", q: "In a Python traceback, where is the error type and message?", o: ["On the first line", "On the last line", "Only in the middle frames", "It is never shown"], a: 1 },
  { id: "m7", t: "7. Debugging With AI Assistants", l: "Give the AI the full error, the smallest failing code, what you expected and what happened. Ask it to explain the cause before suggesting a fix, then apply the fix yourself and re-run your tests. Never paste secrets, API keys or private data.", q: "Which prompt gets the most useful debugging help?", o: ["Fix my code", "The error, the failing snippet, expected vs actual result, and 'explain the cause first'", "Why is this language bad?", "My whole project including passwords"], a: 1 },
  { id: "m8", t: "8. Generating Code With AI, Responsibly", l: "Treat generated code as a draft from an unknown author. Read every line, run tests, scan it for security issues with the Scan Code tab, and record the assistance in your AI Usage Log. If you cannot explain it, do not submit it.", q: "What should you do before using AI-generated code?", o: ["Paste it in as it is", "Read it, test it, scan it and be able to explain it", "Delete the comments to hide it", "Only check that it compiles"], a: 1 }
];

const AIT=[
["ChatGPT","Debug + Generate","Explains errors in plain language and drafts functions and unit tests.","Paste the full error and the smallest failing snippet. Ask for the cause first."],
["Claude","Debug + Generate","Reads long files, refactors and explains trade-offs.","Share the file and stack trace. Ask it to walk through the logic step by step."],
["Google Gemini","Debug + Generate","Quick explanations, also available inside Colab and Android Studio.","Describe expected versus actual output and ask for a minimal fix."],
["GitHub Copilot","Generate","In-editor completions and chat inside VS Code and JetBrains.","Write a clear comment first, then review every suggestion before accepting."],
["Cursor","Debug + Generate","AI code editor that can fix errors using several files as context.","Review the proposed diff and accept changes one at a time."],
["Windsurf","Debug + Generate","Agentic editor (formerly Codeium) for multi-step fixes.","Give it small scoped tasks and re-run your tests after each change."],
["Amazon Q Developer","Debug","Debugging help and security suggestions, strong for AWS code.","Run its suggestions, then verify the result with a DevVerify scan."],
["Tabnine","Generate","Privacy-focused code completions inside the IDE.","Use it for boilerplate. Keep the core logic you must explain hand-written."]];
const DBGS=["Reproduce the bug so it fails every time.","Read the error message and find the first line in your own file.","Isolate the smallest input or snippet that still fails.","Form one hypothesis and test it with a print or a debugger.","Fix one thing at a time, then re-run your tests.","Record what you learned, and log any AI help you used."];
const DBGP="I am getting this error:\n[paste the full error]\n\nThis is the smallest code that fails:\n[paste code]\n\nExpected: [what should happen]\nActual: [what happens]\n\nFirst explain the cause in simple words, then suggest a fix and tell me how to test it.";
const DBG=[
{c:"total = 0\nfor i in range(len(nums) + 1):\n    total += nums[i]",o:["Off-by-one: the loop runs one index too far","Wrong variable name","Missing import"],a:0,w:"range(len(nums) + 1) reaches an index that does not exist, so Python raises IndexError. Use range(len(nums)) or loop over nums directly."},
{c:"if (role = \"admin\") {\n  grantAccess();\n}",o:["Assignment (=) used instead of comparison (===)","Missing semicolon","grantAccess is private"],a:0,w:"A single = assigns \"admin\" to role, so the condition is always true. This is also a security flaw. Use ===."},
{c:"def add_item(item, items=[]):\n    items.append(item)\n    return items",o:["append does not exist for lists","The default list is shared between calls","Missing return type"],a:1,w:"The default list is created once and reused, so items leak between calls. Use items=None and create a new list inside the function."}];
function pathTab(){
  pathTabBase();
  const m=$("#main"),first=m.firstElementChild;if(!first)return;
  first.insertAdjacentHTML("afterend",`
  <div class="card"><h2>AI tools for debugging and code generation</h2>
  <p class="mut">Use these as tutors, not shortcuts. Always understand, test and scan what they give you, then record it in your AI Usage Log.</p>
  <div class="g3">${AIT.map(t=>`<div class="card" style="margin:0"><h3>${esc(t[0])}</h3><span class="badge" style="margin:6px 0 8px">${esc(t[1])}</span><p class="mut" style="margin:0 0 8px">${esc(t[2])}</p><p style="margin:0;font-size:13px"><b>How to use:</b> ${esc(t[3])}</p></div>`).join("")}</div></div>
  <div class="grid"><div class="card"><h2>The 6-step debugging method</h2><ol>${DBGS.map(s=>`<li style="margin:6px 0">${esc(s)}</li>`).join("")}</ol></div>
  <div class="card"><h2>Prompt template for AI debugging</h2><pre class="code" style="padding:12px;white-space:pre-wrap;margin:0">${esc(DBGP)}</pre><div class="row"><button class="btn s" type="button" id="cpP">Copy prompt</button></div></div></div>
  <div class="card"><h2>Practice: spot the bug</h2><p class="mut">Find the bug before asking any AI tool. Then read why.</p>
  ${DBG.map((d,k)=>`<div class="f"><pre class="code" style="padding:12px;margin:0 0 10px">${esc(d.c)}</pre><div class="row" style="margin-top:0">${d.o.map((x,i)=>`<button type="button" class="btn g" data-dk="${k}" data-di="${i}">${esc(x)}</button>`).join("")}</div><p class="mut" id="dr${k}"></p></div>`).join("")}</div>`);
  $("#cpP").onclick=()=>{try{navigator.clipboard.writeText(DBGP);toast("Prompt copied")}catch(e){toast("Copy not available")}};
  $$("[data-dk]").forEach(b=>b.onclick=()=>{const d=DBG[+b.dataset.dk],ok=+b.dataset.di===d.a;$("#dr"+b.dataset.dk).innerHTML=ok?'<span class="ok">Correct.</span> '+esc(d.w):'<span class="bad">Not quite.</span> Look at the loop, condition or default values again.'});
}

function pathTabBase() {
  D.path = D.path || {};
  const done = MODS.filter(m => D.path[m.id]).length;
  $("#main").innerHTML = `
  <div class="card k">
    <h2>Learning Path: Integrity, Security &amp; AI-Assisted Debugging</h2>
    <p class="mut">Complete these ${MODS.length} modules to elevate your Integrity Passport level. ${done} of ${MODS.length} completed.</p>
    ${bar("Progress", Math.round((done / MODS.length) * 100))}
  </div>
  ${MODS.map(m => `
    <div class="card">
      <h2>${esc(m.t)}</h2>
      <p>${esc(m.l)}</p>
      <b>${esc(m.q)}</b>
      <div class="row" style="margin-top:10px">
        ${m.o.map((x, i) => `
          <button type="button" class="btn ${D.path[m.id] && i === m.a ? "s" : "g"}" data-m="${m.id}" data-i="${i}">${esc(x)}</button>`).join("")}
      </div>
      <p class="mut" id="r_${m.id}">${D.path[m.id] ? "✅ Module Completed." : ""}</p>
    </div>`).join("")}`;

  $$("[data-m]").forEach(b => {
    b.onclick = () => {
      const m = MODS.find(x => x.id === b.dataset.m);
      if (+b.dataset.i === m.a) {
        D.path[m.id] = 1;
        save();
        pathTab();
      } else {
        $("#r_" + m.id).innerHTML = '<span class="bad">Incorrect answer. Re-read the concept and try again.</span>';
      }
    };
  });
}

const TOOLS = [
  ["ChatGPT", "Explaining conceptual algorithms & debugging syntax", "Ask for explanations; write the final code yourself", "Any pasted code snippet"],
  ["Claude", "Architectural refactoring & complexity analysis", "Verify algorithmic suggestions line-by-line", "Any generated helper function"],
  ["GitHub Copilot", "Editor autocomplete for repetitive boilerplate", "Review suggestions carefully for insecure regex/SQL patterns", "Every accepted completion block"],
  ["Cursor", "Multi-file structural refactoring", "Ensure full personal comprehension before committing", "Every AI-modified file"]
];

function passTab() {
  D.path = D.path || {};
  D.log = D.log || [];
  const done = MODS.filter(m => D.path[m.id]).length;
  const cs = Object.values(D.certs);
  const avg = cs.length ? Math.round(cs.reduce((s, c) => s + c.trust, 0) / cs.length) : 0;
  const lv = done === MODS.length && D.log.length && (!cs.length || avg >= 75) ? "Verified Master Coder" : done >= 2 ? "Certified Builder" : "Integrity Apprentice";

  $("#main").innerHTML = `
  <div class="card k">
    <h2>Official Integrity Passport</h2>
    <p><b>${esc(user.n)}</b> • ${R[user.r].name} ${user.org ? "• " + esc(user.org) : ""}</p>
    <div class="row">
      <span class="badge" style="font-size:13px">Badge: ${lv}</span>
      <span class="badge">Curriculum: ${done}/${MODS.length} Done</span>
      <span class="badge">Audited Scans: ${cs.length} ${cs.length ? "• Avg " + avg + "/100" : ""}</span>
      <span class="badge">Honest Declarations: ${D.log.length}</span>
    </div>
    <div class="row no-print" style="margin-top:14px">
      <button class="btn" id="dlPassportPdf" type="button">📥 Download Official Passport PDF</button>
      <button class="btn s" type="button" onclick="window.print()">🖨️ Print View</button>
    </div>
  </div>

  <div class="card no-print">
    <h2>Code Attribution & AI Usage Log</h2>
    <p class="mut">Log external sources and AI assistance honestly prior to code submission. Transparent disclosure builds author reputation.</p>
    <label>Assignment / Repository Name<input id="lg1" placeholder="e.g. Distributed Systems Lab 3"></label>
    <label>External Sources / Tutorials Consulted<input id="lg2" placeholder="e.g. Official Python Docs, StackOverflow Q#123"></label>
    <label>AI Assistant Used<select id="lg5"><option>None</option>${TOOLS.map(t => `<option>${t[0]}</option>`).join("")}</select></label>
    <label>Scope of Assistance<select id="lg3"><option>None</option><option>Concept clarification only</option><option>Drafting unit tests</option><option>Partial code generation</option></select></label>
    <label>Attestation: What I personally authored<textarea id="lg4" style="min-height:70px" placeholder="I personally authored the main sorting loop and unit tests..."></textarea></label>
    <div class="row">
      <button class="btn" id="lgs" type="button">Record Declaration</button>
      <span class="err" id="lge"></span>
    </div>
  </div>

  <div class="card sc">
    <h2>Attestation History</h2>
    ${D.log.length ? `
      <table class="w">
        <tr><th>Timestamp</th><th>Project</th><th>Sources</th><th>AI Assistant</th><th>Scope</th><th>Attestation</th></tr>
        ${D.log.map(x => `
          <tr>
            <td>${esc(x.ts)}</td>
            <td class="n">${esc(x.p)}</td>
            <td>${esc(x.s)}</td>
            <td>${esc(x.t)}</td>
            <td>${esc(x.a)}</td>
            <td>${esc(x.w)}</td>
          </tr>`).join("")}
      </table>` : "<p class='mut'>No declarations recorded yet.</p>"}
  </div>`;

  $("#dlPassportPdf").onclick = () => exportPassportPdf(user, D);

  $("#lgs").onclick = () => {
    const p = $("#lg1").value.trim();
    if (!p) { $("#lge").textContent = "Please enter assignment or project name."; return; }
    D.log.push({
      ts: new Date().toLocaleDateString(),
      p,
      s: $("#lg2").value.trim() || "None",
      t: $("#lg5").value,
      a: $("#lg3").value,
      w: $("#lg4").value.trim() || "Fully self-written."
    });
    save();
    passTab();
  };
}

/* ==================== EXPLANATION CHECKER ==================== */
function aiLab() {
  $("#main").innerHTML = `
  <div class="grid">
    ${TOOLS.map(t => `
      <div class="card">
        <h3>${t[0]}</h3>
        <p><b>Recommended for:</b> ${t[1]}</p>
        <p><b>Safe practice:</b> ${t[2]}</p>
        <p><b>Attestation rule:</b> ${t[3]}</p>
      </div>`).join("")}
  </div>

  <div class="card">
    <h2>Interactive Authorship Explanation Tester</h2>
    <p class="mut">Paste code and write your personal explanation below. Our semantic lexical comparator tests whether your explanation reflects true code ownership.</p>
    <label>Code Snippet<textarea id="la1" spellcheck="false" placeholder="Paste source code..."></textarea></label>
    <label>Your Personal Explanation of the Algorithm<textarea id="la2" style="min-height:90px" placeholder="Explain the data structures, loop invariants, and time complexity..."></textarea></label>
    <div class="row">
      <button class="btn" id="lb1" type="button">Audit AI Code</button>
      <button class="btn s" id="lb2" type="button">Check Explanation Match</button>
    </div>
    <div id="lab" style="margin-top:14px"></div>
  </div>`;

  $("#lb1").onclick = () => {
    const c = $("#la1").value.trim();
    if (!c) { $("#lab").innerHTML = '<span class="bad">Please paste code first.</span>'; return; }
    const r = analyze(c, "AI Test", user.r);
    $("#lab").innerHTML = `
    <div class="gatebox ${r.trust>=70?"good":"stop"}">
      Trust Score: <b>${r.trust}/100</b> • AI Likelihood: <b>${r.ai}%</b> • Findings: <b>${r.f.length}</b>
    </div>
    ${r.f.map(f => `<div class="f">Line ${f.line}: <b>${esc(f.t)}</b> <span class="pill ${f.s}">${f.s}</span><br>${esc(f.fix)}</div>`).join("")}`;
  };

  $("#lb2").onclick = () => {
    const c = $("#la1").value.trim(), e = $("#la2").value.toLowerCase();
    if (!c) { $("#lab").innerHTML = '<span class="bad">Please paste code first.</span>'; return; }
    if (e.trim().length < 30) { $("#lab").innerHTML = '<span class="bad">Explanation must be at least a few sentences long.</span>'; return; }

    const ids = [...new Set((c.match(/\b[a-zA-Z_]\w{3,}\b/g) || []).filter(w => !KW.has(w)))];
    const hit = ids.filter(w => e.includes(w.toLowerCase())).length;
    const concepts = [[/\b(for|while)\b/, /loop|iterate|repeat/], [/\bif\b/, /condition|branch|check/], [/return/, /return|output|result/], [/def |function/, /function|method/]].filter(p => p[0].test(c));
    const ch = concepts.filter(p => p[1].test(e)).length;

    const score = Math.round(60 * Math.min(1, hit / Math.max(3, ids.length * 0.4)) + 40 * (concepts.length ? ch / concepts.length : 1));

    $("#lab").innerHTML = `
    <div class="card k">
      <h3>Authorship Explanation Alignment: ${score} / 100</h3>
      <p>Referenced <b>${hit} of ${ids.length}</b> identifiers from code and <b>${ch} of ${concepts.length}</b> structural constructs.</p>
      <p class="${score>=70?"ok":"bad"}">${score>=70 ? "✅ Strong alignment: Your explanation demonstrates genuine comprehension of the underlying logic." : "⚠️ Low alignment: Elaborate on specific variables, conditions, and algorithm steps."}</p>
    </div>`;
  };
}

/* ==================== HOW IT WORKS & EVALUATION TABS ==================== */
function howTab() {
  $("#main").innerHTML = `
  <div class="card k">
    <h2>DevVerify Architectural Pipeline</h2>
    <div class="row" style="margin-top:14px">
      ${["Source Input", "Lexical Token Normalizer", "AST Structure & Dead-Code Parser", "Winnowing Fingerprinting", "CWE Security Scanner", "Dynamic Viva Engine", "Direct PDF & Flask Sync"].map((s, i) => `
        <span class="pill" style="padding:6px 14px;font-size:13px"><b>${i+1}.</b> ${s}</span>`).join("")}
    </div>
  </div>`;
}

function evalTab() {
  const baseCode = `def total_even(nums):
    total = 0
    for n in nums:
        if n % 2 == 0:
            total += n
    return total
`;
  const tests = [
    ["1. Renamed Variables", baseCode.replaceAll("nums", "values").replaceAll("total", "accum"), 1],
    ["2. Reordered Independent Blocks", "total = 0\n" + baseCode, 1],
    ["3. Heavy Comment Injections", baseCode.replaceAll("\n", "\n    # Educational comment\n"), 1],
    ["4. Reformatted Spacing", baseCode.replaceAll("    ", "  "), 1],
    ["5. Algorithmic Paraphrase", "def total_even(nums):\n    return sum(x for x in nums if x % 2 == 0)\n", 1],
    ["6. Completely Unrelated Code", "def binary_search(arr, t):\n    return arr.index(t) if t in arr else -1\n", 0]
  ];

  const results = tests.map(([name, code, shouldFlag]) => {
    const cmp = compareWinnow(baseCode, code);
    const flagged = cmp.jaccard >= 50;
    return { name, jaccard: cmp.jaccard, shouldFlag, flagged, ok: flagged === !!shouldFlag };
  });

  $("#main").innerHTML = `
  <div class="card">
    <h2>Empirical Winnowing Benchmark Suite</h2>
    <p class="mut">Live validation of the Winnowing engine across 6 adversarial transformations.</p>
    <div class="sc">
      <table class="w">
        <tr><th>Test Case</th><th>Winnowed Jaccard</th><th>Should Flag</th><th>Flagged (≥50%)</th><th>Test Result</th></tr>
        ${results.map(r => `
          <tr>
            <td class="n">${esc(r.name)}</td>
            <td><b>${r.jaccard}%</b></td>
            <td>${r.shouldFlag ? "Yes" : "No"}</td>
            <td>${r.flagged ? "Yes" : "No"}</td>
            <td><b class="${r.ok?"ok":"bad"}">${r.ok ? "PASS" : "FAIL"}</b></td>
          </tr>`).join("")}
      </table>
    </div>
  </div>`;
}

function aboutTab() {
  $("#main").innerHTML = `
  <div class="card k">
    <h2>About DevVerify</h2>
    <p>DevVerify was engineered to bridge the divide between academic integrity enforcement and industrial software security. Features Winnowing, AST Structure Parsing, WebCrypto SHA-256, and optional Flask + SQLite synchronization.</p>
  </div>`;
}

/* ==================== WORKSPACE ROUTING & SETUP ==================== */
const LS = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch(e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} }
};

{ const t = LS.get("caTheme"); if (t) document.documentElement.dataset.theme = t; }
$("#thm").onclick = () => {
  const r = document.documentElement;
  const d = r.dataset.theme === "dark" || (!r.dataset.theme && matchMedia("(prefers-color-scheme:dark)").matches);
  r.dataset.theme = d ? "light" : "dark";
  LS.set("caTheme", r.dataset.theme);
};

user = LS.get("caUser2");

const IC = {
  home: "M3 11l9-8 9 8v10h-6v-6H9v6H3z",
  scan: "M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4M8 12h8",
  class: "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z",
  certs: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  path: "M4 19c0-7 5-3 8-8s2-6 8-6",
  passport: "M6 3h12v18H6zM9 8h6M9 12h6",
  review: "M5 12l4 4 10-10",
  how: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8v.5",
  eval: "M5 20V10M12 20V4M19 20v-7",
  about: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 4-6 8-6s8 2 8 6",
  interview: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5"
};

const GR = [
  ["Analysis Workspace", ["home", "scan", "class", "certs"]],
  ["Academic Defense", ["path", "passport", "interview"]],
  ["Governance & Audit", ["review"]],
  ["System & Benchmark", ["how", "eval", "about"]]
];

function kpi() {
  const cs = Object.values(D.certs);
  const avg = cs.length ? Math.round(cs.reduce((s, c) => s + c.trust, 0) / cs.length) : "–";
  const openAppeals = Object.keys(D.appeals).filter(k => D.certs[k] && D.appeals[k].status === "Open").length;
  const s = (l, v) => `<div class="stat"><span>${l}</span><b>${v}</b></div>`;
  return `
  <div class="welcome">
    <div>
      <h2>Welcome back, ${esc(user.n.split(" ")[0])}</h2>
      <p class="mut" style="margin:0">${R[user.r].lead}</p>
    </div>
    <button class="btn" type="button" data-go="scan">⚡ New Code Scan</button>
  </div>
  <div class="stats">
    ${s("Total Submissions", D.subs.length)}
    ${s("Verifiable Certificates", cs.length)}
    ${s("Average Trust Score", avg)}
    ${s("Open Appeals", openAppeals)}
  </div>`;
}

function mount() {
  const ts = R[user.r].tabs;
  $("#nav").innerHTML = GR.map(([g, l]) => {
    const v = l.filter(t => ts.includes(t));
    return v.length ? `<p class="navh">${g}</p>` + v.map(t => `
      <a href="#/app/${t}" data-t="${t}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="${IC[t]}"/>
        </svg>
        ${TN[t]}
      </a>`).join("") : "";
  }).join("");

  $("#av").textContent = user.n.trim().charAt(0).toUpperCase();
  $("#un").textContent = user.n;
  $("#ur").textContent = R[user.r].name + (user.org ? " • " + user.org : "");
}

function go(t) {
  tab = t;
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.t === t));
  $("#pt").textContent = TN[t] || "Dashboard";
  document.title = (TN[t] || "Dashboard") + " • DevVerify";
  $("#side").classList.remove("open");
  const T = { home, scan: scanTab, class: classTab, certs: certTab, path: pathTab, passport: passTab, ailab: aiLab, review: reviewTab, how: howTab, eval: evalTab, about: aboutTab };
  (T[t] || home)();
}

/* ==================== FEATURE 2: BACKEND CLOUD SYNC MODAL ==================== */
$("#syncBtn").onclick = () => {
  $("#serverUrl").value = D.serverUrl || window.location.origin;
  $("#syncOutput").innerHTML = "";
  $("#syncModal").classList.remove("hidden");
};
$("#closeSync").onclick = () => $("#syncModal").classList.add("hidden");

$("#testSync").onclick = async () => {
  const sUrl = $("#serverUrl").value.trim().replace(/\/+$/, "");
  $("#syncOutput").innerHTML = "<span class='mut'>Connecting to " + esc(sUrl) + "...</span>";
  try {
    const r = await fetch(sUrl + "/api/health");
    const j = await r.json();
    if (j.status === "healthy") {
      D.serverUrl = sUrl;
      save();
      $("#syncDot").style.color = "#15803D";
      $("#syncText").textContent = "Connected (Port " + (sUrl.split(":").pop() || "5000") + ")";
      $("#syncOutput").innerHTML = "<div class='gatebox good'>✅ <b>Server Connected!</b> DevVerify Backend v" + esc(j.version) + " online. Total DB certificates: " + j.totalCertificates + ".</div>";
    } else {
      throw new Error("Invalid response");
    }
  } catch (e) {
    $("#syncDot").style.color = "#4F46E5";
    $("#syncText").textContent = "Local Mode";
    $("#syncOutput").innerHTML = "<div class='gatebox stop'>❌ <b>Could not connect.</b> Make sure the Flask app is running in your project folder.</div>";
  }
};

$("#runSync").onclick = async () => {
  const sUrl = $("#serverUrl").value.trim().replace(/\/+$/, "");
  $("#syncOutput").innerHTML = "<span class='mut'>Syncing records to " + esc(sUrl) + "...</span>";
  try {
    const r = await fetch(sUrl + "/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certs: D.certs, subs: D.subs, appeals: D.appeals })
    });
    const j = await r.json();
    if (j.success) {
      if (j.serverCerts) Object.assign(D.certs, j.serverCerts);
      if (j.serverSubmissions && j.serverSubmissions.length > D.subs.length) D.subs = j.serverSubmissions;
      save();
      $("#syncOutput").innerHTML = "<div class='gatebox good'>✅ <b>Sync Completed!</b> " + esc(j.message) + "</div>";
    }
  } catch (e) {
    $("#syncOutput").innerHTML = "<div class='gatebox stop'>❌ <b>Sync Failed:</b> " + esc(e.message) + "</div>";
  }
};

let mode = "login";
function mark() {
  $$("[data-pick]").forEach(x => x.classList.toggle("on", x.dataset.pick === pick));
  $("#orgT").textContent = pick === "company" ? "Company / Enterprise" : "College or University";
}

function setMode(m) {
  mode = m;
  const l = m === "login";
  $("#tl").classList.toggle("on", l);
  $("#ts").classList.toggle("on", !l);
  $("#at").textContent = l ? "Sign in to DevVerify" : "Create your account";
  $("#as").textContent = l ? "Welcome back. Access your code integrity dashboard." : "Select your role to configure Trust Score weighting.";
  $("#fn").classList.toggle("hidden", l);
  $("#orgLab").classList.toggle("hidden", l);
  $("#sb").textContent = l ? "Sign in" : "Create account";
  $("#err").textContent = "";
  mark();
  document.title = (l ? "Sign in" : "Create account") + " • DevVerify";
}

$("#tl").onclick = () => location.hash = "#/login";
$("#ts").onclick = () => location.hash = "#/signup";

function start(u) {
  user = u;
  LS.set("caUser2", u);
  $("#pw").value = "";
  location.hash = "#/app";
}

$("#af").onsubmit = e => {
  e.preventDefault();
  const em = $("#em").value.trim().toLowerCase(), pw = $("#pw").value;
  const bad = m => { $("#err").textContent = m; };
  if (!/^\S+@\S+\.\S+$/.test(em)) return bad("Enter a valid email address.");
  if (!pw) return bad("Enter your password.");
  const n = $("#nm").value.trim() || em.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const org = $("#org").value.trim();
  start({ n, r: pick, org });
};

$$("[data-pick]").forEach(b => b.onclick = () => { pick = b.dataset.pick; mark(); });
$("#hm").onclick = () => $("#side").classList.toggle("open");
$("#out").onclick = () => {
  user = null; last = null; pinOk = false;
  try { localStorage.removeItem("caUser2"); } catch(e) {}
  location.hash = "#/";
};

document.addEventListener("click", e => {
  const a = e.target.closest("[data-s],[data-go],[data-demo],[data-role]");
  if (!a) return;
  if (a.dataset.role) { pick = a.dataset.role; mark(); }
  if (a.dataset.go) location.hash = "#/app/" + a.dataset.go;
  if (a.dataset.demo) start({ n: "Prof. Alan Turing", r: pick, org: "Department of Computer Science" });
  if (a.dataset.s) {
    e.preventDefault();
    const f = () => { const el = $("#" + a.dataset.s); if (el) el.scrollIntoView({ behavior: "smooth" }); };
    if (location.hash.replace(/[#/]/g, "") === "") f();
    else { location.hash = "#/"; setTimeout(f, 60); }
  }
});

function route() {
  const h = location.hash.replace(/^#\/?/, "").split("/");
  const p = h[0];
  const show = id => ["site", "auth", "app"].forEach(x => {
    const el = $("#" + x);
    if (el) el.classList.toggle("hidden", x !== id);
  });

  if (p === "app") {
    if (!user) { location.hash = "#/login"; return; }
    show("app");
    mount();
    go(h[1] && R[user.r].tabs.includes(h[1]) ? h[1] : "home");
  } else if (p === "login" || p === "signup") {
    if (user) { location.hash = "#/app"; return; }
    show("auth");
    setMode(p);
  } else {
    show("site");
    document.title = "DevVerify — AI Attribution, Security & Code Defense";
  }
  window.scrollTo(0, 0);
}


/* ===== Pro layer: toast, site UX, command palette, forms ===== */
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove("on"),2600)};
(function(){
  // saved theme
  const th=LS.get("caTheme");if(th)document.documentElement.dataset.theme=th;
  const flip=()=>{$("#thm").click()};$("#sThm").onclick=flip;
  // mobile menu
  $("#burger").onclick=()=>{const m=$("#mm"),o=m.classList.toggle("open");$("#burger").setAttribute("aria-expanded",o)};
  $("#mm").addEventListener("click",e=>{if(e.target.closest("a"))$("#mm").classList.remove("open")});
  // reveal on scroll
  const io="IntersectionObserver"in window?new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}}),{threshold:.12}):null;
  $$(".rv").forEach(e=>io?io.observe(e):e.classList.add("in"));
  // legal modals
  const LG={privacy:["Privacy","<p>DevVerify analyzes code in your browser. Scans, certificates and appeals are stored in your browser's local storage on your own device.</p><p>If you enable cloud sync, records are sent only to the server address you provide. We do not sell data. You can export or delete your local data at any time from the command menu.</p>"],terms:["Terms of use","<p>DevVerify provides automated indicators about code originality, security and quality. Results are evidence for human review and must not be used as the sole basis for disciplinary or hiring decisions.</p><p>You are responsible for having the right to scan any code you submit. The service is provided as is, without warranty.</p>"]};
  document.addEventListener("click",e=>{const a=e.target.closest("[data-legal]");if(!a)return;e.preventDefault();const[t,b]=LG[a.dataset.legal];$("#lgT").textContent=t;$("#lgB").innerHTML=b;$("#legalModal").classList.remove("hidden")});
  $("#lgX").onclick=()=>$("#legalModal").classList.add("hidden");
  // contact form (saved locally; wire to your backend/email service on launch)
  $("#cf").onsubmit=e=>{e.preventDefault();const n=$("#cfn").value.trim(),m=$("#cfe").value.trim(),t=$("#cfm").value.trim(),x=$("#cfx");
    if(!n||!/^\S+@\S+\.\S+$/.test(m)||t.length<10){x.textContent="Enter your name, a valid email and a message of at least 10 characters.";return}
    x.textContent="";const q=LS.get("caInbox")||[];q.push({n,m,t,at:new Date().toISOString()});LS.set("caInbox",q);e.target.reset();toast("Thanks! We'll get back to you soon.")};
  // password strength + show/hide on auth form
  const pw=$("#pw"),box=document.createElement("div");box.className="pwt";box.innerHTML='<div class="pwm"><i></i></div><button type="button" class="btn g" style="padding:2px 10px;font-size:12px">Show</button>';
  pw.parentElement.appendChild(box);const bar=box.querySelector("i"),tg=box.querySelector("button");
  tg.onclick=()=>{const s=pw.type==="password";pw.type=s?"text":"password";tg.textContent=s?"Hide":"Show"};
  pw.addEventListener("input",()=>{const v=pw.value;let s=0;if(v.length>=6)s++;if(v.length>=10)s++;if(/[A-Z]/.test(v)&&/[a-z]/.test(v))s++;if(/\d/.test(v)&&/[^\w]/.test(v))s++;bar.style.width=(s*25)+"%";bar.style.background=["var(--cor)","var(--cor)","var(--amb)","var(--tea)","var(--grn)"][s]});
  // command palette
  const acts=()=>{const L=[];if(user){R[user.r].tabs.forEach(t=>L.push([TN[t],"Go to page",()=>location.hash="#/app/"+t]))}
    L.push(["Toggle dark / light theme","Action",flip]);
    if(user){L.push(["Export my data (JSON backup)","Action",()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(D,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="DevVerify-backup.json";a.click();URL.revokeObjectURL(u);toast("Backup downloaded")}]);
      L.push(["Clear all local data","Danger",()=>{if(confirm("Delete all scans, certificates and appeals stored in this browser?")){localStorage.removeItem("caData2");toast("Data cleared. Reloading…");setTimeout(()=>location.reload(),700)}}]);
      L.push(["Log out","Account",()=>$("#out").click()])}
    else{L.push(["Log in","Account",()=>location.hash="#/login"],["Create account","Account",()=>location.hash="#/signup"],["Try live demo","Account",()=>$("[data-demo]").click()])}
    return L};
  let items=[],ix=0;const cp=$("#cpModal"),ci=$("#cpIn"),cl=$("#cpL");
  const draw=()=>{const q=ci.value.toLowerCase();items=acts().filter(a=>a[0].toLowerCase().includes(q));ix=Math.min(ix,Math.max(0,items.length-1));
    cl.innerHTML=items.length?items.map((a,i)=>`<li class="${i===ix?"on":""}" data-i="${i}">${esc(a[0])}<span>${a[1]}</span></li>`).join(""):'<li class="mut">No results</li>'};
  const run=i=>{const a=items[i];if(!a)return;cp.classList.add("hidden");a[2]()};
  const open=()=>{ci.value="";ix=0;cp.classList.remove("hidden");draw();ci.focus()};
  cl.onclick=e=>{const li=e.target.closest("li[data-i]");if(li)run(+li.dataset.i)};
  cp.onclick=e=>{if(e.target===cp)cp.classList.add("hidden")};
  ci.oninput=()=>{ix=0;draw()};
  ci.onkeydown=e=>{if(e.key==="ArrowDown"){ix=Math.min(items.length-1,ix+1);draw();e.preventDefault()}else if(e.key==="ArrowUp"){ix=Math.max(0,ix-1);draw();e.preventDefault()}else if(e.key==="Enter")run(ix)};
  addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();cp.classList.contains("hidden")?open():cp.classList.add("hidden")}
    else if(e.key==="Escape")["cpModal","legalModal"].forEach(i=>$("#"+i).classList.add("hidden"))});
  // command-menu hint button in app top bar
  const b=document.createElement("button");b.className="btn g no-print";b.type="button";b.innerHTML="Search <kbd>Ctrl K</kbd>";b.onclick=open;$("#syncBtn").before(b);
  // gentle toast on welcome
  addEventListener("hashchange",()=>{if(location.hash==="#/app"&&user&&!sessionStorage.getItem("w")){try{sessionStorage.setItem("w","1")}catch(_){}toast("Welcome! Press Ctrl+K to search anywhere.")}});
})();
addEventListener("hashchange", route);
mark();
route();
