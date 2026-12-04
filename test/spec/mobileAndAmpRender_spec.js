import { renderAmpOrMobileAd } from 'src/mobileAndAmpRender';
import * as postscribeRender from 'src/postscribeRender'
import * as utils from 'src/utils';
import { expect } from 'chai';
import { mocks } from 'test/helpers/mocks';
import { merge } from 'lodash';
import { writeAdHtml } from 'src/postscribeRender';


function renderingMocks() {
  return {
    messages: [],
    getWindowObject: function () {
      return {
        document: {
          body: {
            appendChild: sinon.spy(),
          },
          createComment: () => true,
        },
        parent: {
          postMessage: sinon.spy(),
          $$PREBID_GLOBAL$$: {
            renderAd: sinon.spy(),
          },
        },
        postMessage: (message, domain) => {
          this.messages[0](message);
        },
        top: null,
        $sf: {
          ext: {
            register: sinon.spy(),
            expand: sinon.spy(),
          },
        },
        addEventListener: (type, listener, capture) => {
          this.messages.push(listener);
        },
        innerWidth: 300,
        innerHeight: 250,
      };
    },
  };
}

describe("renderingManager", function () {
  let xhr;
  let requests;

  before(function () {
    xhr = sinon.useFakeXMLHttpRequest();
    xhr.onCreate = (request) => requests.push(request);
  });

  beforeEach(function () {
    requests = [];
  });

  after(function () {
    xhr.restore();
  });

  describe("mobile creative", function () {
    let writeHtmlSpy;
    let sendRequestSpy;
    let triggerPixelSpy;
    let mockWin;

    before(function () {
      writeHtmlSpy = sinon.spy(postscribeRender, "writeAdHtml");
      sendRequestSpy = sinon.spy(utils, "sendRequest");
      triggerPixelSpy = sinon.spy(utils, "triggerPixel");
      mockWin = merge(
        mocks.createFakeWindow("http://example.com"),
        renderingMocks().getWindowObject()
      );
    });

    afterEach(function () {
      writeHtmlSpy.resetHistory();
      sendRequestSpy.resetHistory();
      triggerPixelSpy.resetHistory();
    });

    after(function () {
      writeHtmlSpy.restore();
      sendRequestSpy.restore();
      triggerPixelSpy.restore();
    });

    it("should render mobile app creative", function () {
      let ucTagData = {
        cacheHost: "example.com",
        cachePath: "/path",
        uuid: "123",
        size: "300x250",
      };

      renderAmpOrMobileAd(ucTagData, true);

      let response = {
        width: 300,
        height: 250,
        crid: 123,
        adm: "ad-markup",
        wurl: "https://test.prebidcache.wurl",
      };
      requests[0].respond(200, {}, JSON.stringify(response));
      expect(writeHtmlSpy.callCount).to.equal(1);
      expect(sendRequestSpy.args[0][0]).to.equal(
        "https://example.com/path?uuid=123"
      );
    });

    it("should render mobile app creative with missing cache wurl", function () {
      let ucTagData = {
        cacheHost: "example.com",
        cachePath: "/path",
        uuid: "123",
        size: "300x250",
      };

      renderAmpOrMobileAd(ucTagData, true);

      let response = {
        width: 300,
        height: 250,
        crid: 123,
        adm: "ad-markup",
      };
      requests[0].respond(200, {}, JSON.stringify(response));
      expect(writeHtmlSpy.callCount).to.equal(1);
      expect(sendRequestSpy.args[0][0]).to.equal(
        "https://example.com/path?uuid=123"
      );
    });

    it("should render mobile app creative using default cacheHost and cachePath", function () {
      let ucTagData = {
        uuid: "123",
        size: "300x250",
      };
      renderAmpOrMobileAd(ucTagData, true);

      let response = {
        width: 300,
        height: 250,
        crid: 123,
        adm: "ad-markup",
      };
      requests[0].respond(200, {}, JSON.stringify(response));
      expect(writeHtmlSpy.callCount).to.equal(1);
      expect(sendRequestSpy.args[0][0]).to.equal(
        "https://prebid.adnxs.com/pbc/v1/cache?uuid=123"
      );
    });

  //   it('should catch errors from creative', function (done) {
  //     window.addEventListener('error', e => {
  //       done(e.error);
  //     });

  //     const consoleErrorSpy = sinon.spy(console, 'error');

  //     let ucTagData = {
  //       cacheHost: 'example.com',
  //       cachePath: '/path',
  //       uuid: '123',
  //       size: '300x250'
  //     };

  //     renderAmpOrMobileAd(ucTagData, true);

  //     let response = {
  //       width: 300,
  //       height: 250,
  //       crid: 123,
  //       adm: '<script src="notExistingScript.js"></script>'
  //     };
  //     requests[0].respond(200, {}, JSON.stringify(response));

  //     setTimeout(() => {
  //       expect(consoleErrorSpy.callCount).to.equal(1);
  //       done();
  //     }, 10);
  //   });
  });

  describe("amp creative", function () {
    let sandbox;
    let writeHtmlSpy;
    let sendRequestSpy;
    let triggerPixelSpy;
    let mockWin;
    let ucTagData;
    let response;

    beforeEach(function () {
      sandbox = sinon.sandbox.create();
      writeHtmlSpy = sandbox.spy(postscribeRender, "writeAdHtml");
      sendRequestSpy = sandbox.spy(utils, "sendRequest");
      triggerPixelSpy = sandbox.spy(utils, "triggerPixel");
      ucTagData = {
        cacheHost: "example.com",
        cachePath: "/path",
        uuid: "123",
        size: "300x250",
      };
      response = {
        width: 300,
        height: 250,
        crid: 123,
        adm: "ad-markup${AUCTION_PRICE}",
        wurl: "https://test.prebidcache.wurl",
      };
    });



    afterEach(function () {
      sandbox.restore();
    });

    it('should send embed-resize message', () => {
      sandbox.spy(window.parent, 'postMessage');
      ucTagData.size = '400x500'
      renderAmpOrMobileAd(ucTagData);
      requests[0].respond(200, {}, JSON.stringify(response));
      sinon.assert.calledWith(window.parent.postMessage, {
        sentinel: "amp",
        type: "embed-size",
        width: 400,
        height: 500,
      });
    })

    it("should render amp creative", function () {
      ucTagData.hbPb = "10.00";
      renderAmpOrMobileAd(ucTagData);


      requests[0].respond(200, {}, JSON.stringify(response));
      expect(writeHtmlSpy.args[0][0]).to.equal(
        "<!--Creative 123 served by Prebid.js Header Bidding-->ad-markup10.00"
      );
      expect(sendRequestSpy.args[0][0]).to.equal(
        "https://example.com/path?uuid=123"
      );
      expect(triggerPixelSpy.args[0][0]).to.equal(
        "https://test.prebidcache.wurl"
      );
    });

    it("should replace AUCTION_PRICE with response.price over hbPb", function () {
      renderAmpOrMobileAd(ucTagData);
      response.price = 12.5;
      requests[0].respond(200, {}, JSON.stringify(response));
      expect(writeHtmlSpy.args[0][0]).to.equal(
        "<!--Creative 123 served by Prebid.js Header Bidding-->ad-markup12.5"
      );
      expect(sendRequestSpy.args[0][0]).to.equal(
        "https://example.com/path?uuid=123"
      );
      expect(triggerPixelSpy.args[0][0]).to.equal(
        "https://test.prebidcache.wurl"
      );
    });

    it("should replace AUCTION_PRICE with with empty value when neither price nor hbPb exist", function () {
      renderAmpOrMobileAd(ucTagData);
      requests[0].respond(200, {}, JSON.stringify(response));
      expect(writeHtmlSpy.args[0][0]).to.equal(
        "<!--Creative 123 served by Prebid.js Header Bidding-->ad-markup"
      );
      expect(sendRequestSpy.args[0][0]).to.equal(
        "https://example.com/path?uuid=123"
      );
      expect(triggerPixelSpy.args[0][0]).to.equal(
        "https://test.prebidcache.wurl"
      );
    });
  });

  describe("impression event (ext.prebid.events.imp)", function () {
    const IMP_URL = "https://pbs.example.com/event?t=imp&b=bid-1&a=1001&bidder=rubicon";
    let sandbox;
    let triggerPixelSpy;
    let loadScriptStub;
    let ucTagData;
    let response;

    function respond(body) {
      requests[0].respond(200, {}, JSON.stringify(body));
    }

    function pixels() {
      return triggerPixelSpy.args.map((args) => args[0]);
    }

    function mraidLoadArgs() {
      return loadScriptStub.args.filter((args) => args[1] === "mraid.js");
    }

    beforeEach(function () {
      sandbox = sinon.sandbox.create();
      sandbox.stub(postscribeRender, "writeAdHtml");
      sandbox.stub(utils, "writeAdUrl");
      triggerPixelSpy = sandbox.stub(utils, "triggerPixel");
      loadScriptStub = sandbox.stub(utils, "loadScript").callsFake(() => ({ outerHTML: "" }));
      ucTagData = {
        cacheHost: "example.com",
        cachePath: "/path",
        uuid: "123",
        size: "300x250",
      };
      response = {
        width: 300,
        height: 250,
        crid: 123,
        adm: "ad-markup",
        wurl: "https://test.prebidcache.wurl",
        ext: { prebid: { type: "banner", events: { win: "https://pbs.example.com/event?t=win", imp: IMP_URL } } },
      };
    });

    afterEach(function () {
      sandbox.restore();
      delete window.mraid;
      delete window.MRAID_ENV;
    });

    describe("not a mobile app (AMP)", function () {
      it("fires the impression event immediately, once, after wurl", function () {
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl", IMP_URL]);
        expect(loadScriptStub.called).to.equal(false);
      });

      it("does nothing extra when the cached bid has no imp event", function () {
        delete response.ext.prebid.events.imp;
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl"]);
      });

      it("does nothing extra when the cached bid has no ext", function () {
        delete response.ext;
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl"]);
      });

      it("skips video bids (VAST owns the impression)", function () {
        response.ext.prebid.type = "video";
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl"]);
      });

      it("fires for nurl-only bids", function () {
        delete response.adm;
        response.nurl = "https://dsp.example.com/nurl";
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl", IMP_URL]);
      });

      it("does not fire when there is nothing to render", function () {
        delete response.adm;
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl"]);
      });

      it("fires imp and burl once each", function () {
        response.burl = "https://dsp.example.com/burl";
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()).to.deep.equal([
          "https://test.prebidcache.wurl",
          IMP_URL,
          "https://dsp.example.com/burl",
        ]);
      });

      it("decodes an encoded imp url like wurl", function () {
        response.ext.prebid.events.imp = encodeURIComponent(IMP_URL);
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()[1]).to.equal(IMP_URL);
      });

      it("falls back to the raw url when decoding fails", function () {
        const bad = "https://pbs.example.com/event?t=imp&x=%E0%A4%A";
        response.ext.prebid.events.imp = bad;
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(pixels()[1]).to.equal(bad);
      });
    });

    describe("mobile app", function () {
      beforeEach(function () {
        ucTagData.env = "mobile-app";
        response.burl = "https://dsp.example.com/burl";
      });

      it("waits for MRAID and loads mraid.js once for imp and burl", function () {
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(mraidLoadArgs().length).to.equal(1);
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl"]);
      });

      it("fires imp and burl when mraid.js fails to load", function () {
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        mraidLoadArgs()[0][3]();
        expect(pixels()).to.deep.equal([
          "https://test.prebidcache.wurl",
          IMP_URL,
          "https://dsp.example.com/burl",
        ]);
      });

      it("fires immediately when mraid.js loads but MRAID is not available", function () {
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        mraidLoadArgs()[0][2]();
        expect(pixels()).to.include(IMP_URL);
      });

      it("fires on MRAID v3 exposureChange > 0, only once", function () {
        const listeners = {};
        window.MRAID_ENV = { version: "3.0" };
        window.mraid = {
          getState: () => "default",
          addEventListener: (ev, fn) => { listeners[ev] = fn; },
          removeEventListener: (ev) => { delete listeners[ev]; },
        };
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        mraidLoadArgs()[0][2]();
        listeners.exposureChange(0);
        expect(pixels()).to.not.include(IMP_URL);
        listeners.exposureChange(50);
        expect(listeners.exposureChange).to.equal(undefined);
        expect(pixels().filter((url) => url === IMP_URL).length).to.equal(1);
        expect(pixels().filter((url) => url === "https://dsp.example.com/burl").length).to.equal(1);
      });

      it("fires right away on MRAID v2 when already viewable", function () {
        window.MRAID_ENV = { version: "2.0" };
        window.mraid = {
          getState: () => "default",
          isViewable: () => true,
          addEventListener: sinon.spy(),
          removeEventListener: sinon.spy(),
        };
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        mraidLoadArgs()[0][2]();
        expect(pixels()).to.include(IMP_URL);
      });

      it("fires for nurl-only bids through MRAID", function () {
        delete response.adm;
        response.nurl = "https://dsp.example.com/nurl";
        renderAmpOrMobileAd(ucTagData);
        respond(response);
        expect(mraidLoadArgs().length).to.equal(1);
        mraidLoadArgs()[0][3]();
        expect(pixels()).to.deep.equal(["https://test.prebidcache.wurl", IMP_URL]);
      });
    });
  });
});

describe('writeAdHtml', () => {

  afterEach(() => {
    window.testScriptExecuted = undefined;
  });

  it('removes DOCTYPE from markup', () => {
    const ps = sinon.stub();
    writeAdHtml('<!DOCTYPE html><div>mock-ad</div>', ps);
    sinon.assert.calledWith(ps, sinon.match.any, '<div>mock-ad</div>')
  });

  it('removes lowercase doctype from markup', () => {
    const ps = sinon.stub();
    writeAdHtml('<!doctype html><div>mock-ad</div>', ps);
    sinon.assert.calledWith(ps, sinon.match.any, '<div>mock-ad</div>')
  });

  it('should execute script tag inserted into the body', () => {
    const markup = '<script>window.testScriptExecuted=true;</script>'
    writeAdHtml(markup);
    expect(window.testScriptExecuted).to.equal(true);
  });

  it('should handle single quotes with inner double quotes', () => {
    const input = `<img title='uh "oh" > this should all be inside the title attribute'>`;
    console.log('Input: ', input);

    writeAdHtml(input);

    const img = document.querySelector('img:last-of-type');
    if (img) {
      console.log('Output:', img.outerHTML);
      console.log('Title: ', img.getAttribute('title'));

      const expected = 'uh "oh" > this should all be inside the title attribute';
      expect(img.getAttribute('title')).to.equal(expected);
    }
  });

  it('should handle JSON in data attributes with single quotes', () => {
    const input = `<div data-json='{"key": "value"}'>Test</div>`;
    console.log('Input: ', input);

    writeAdHtml(input);

    const div = document.querySelector('div[data-json]:last-of-type');
    if (div) {
      console.log('Output:', div.outerHTML);
      console.log('Data:  ', div.getAttribute('data-json'));

      const dataJson = div.getAttribute('data-json');
      expect(dataJson).to.equal('{"key": "value"}');

      const parsed = JSON.parse(dataJson);
      expect(parsed.key).to.equal('value');
    }
  });
})
